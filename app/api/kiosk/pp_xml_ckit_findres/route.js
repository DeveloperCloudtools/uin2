import { prisma } from "@/lib/prisma";
import { authenticateKiosk } from "@/lib/kioskAuth";
import { dateFromIso, lisbonToday, toProtelReservation } from "@/lib/kioskReservations.mjs";

const RES_NO_PATTERN = /^[A-Z0-9-]{1,50}$/;

// Procura em kioskReservations a reserva com internal_res_no = resNo
// (GET ?resNo=PL546410253P2). Responde no formato do Protel: um array com a
// reserva, ou [] se não existir (o InternalResNo é único).
export async function GET(request) {
  const auth = await authenticateKiosk(request, { requiredFeatures: ["checkin"] });
  if (auth.response) return auth.response;

  const resNo = (new URL(request.url).searchParams.get("resNo") ?? "").trim().toUpperCase();
  if (!RES_NO_PATTERN.test(resNo)) {
    return Response.json({ error: "INVALID_RES_NO" }, { status: 400 });
  }

  try {
    // Reservas cujo check-out já passou são apagadas e nunca são devolvidas.
    const today = dateFromIso(lisbonToday());
    await prisma.kioskReservations.deleteMany({ where: { date_co: { lt: today } } });

    const row = await prisma.kioskReservations.findFirst({
      where: { internal_res_no: resNo },
    });
    return Response.json(row ? [toProtelReservation(row)] : []);
  } catch (error) {
    console.error("KIOSK FINDRES ERROR:", error);
    return Response.json(
      { error: "Não foi possível pesquisar a reserva." },
      { status: 500 }
    );
  }
}
