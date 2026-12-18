import { prisma } from "@/lib/prisma";
import { authenticateKiosk } from "@/lib/kioskAuth";
import {
  groupReservation,
  surnameMatches,
  validateReservationLookup,
  validateReservationUpdate,
} from "@/lib/kioskReservation.mjs";

const notFound = () =>
  Response.json({ error: "Reserva não encontrada." }, { status: 404 });

// Devolve a reserva pelo número e pelo apelido de um dos hóspedes.
export async function GET(request) {
  const auth = await authenticateKiosk(request, {
    requiredFeatures: ["checkin", "checkout"],
  });
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const validation = validateReservationLookup({
    reservation_number: searchParams.get("reservation_number"),
    surname: searchParams.get("surname"),
  });
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  try {
    const rows = await prisma.guestsCheckinsReservations.findMany({
      where: { reservation_number: validation.data.reservationNumber },
      orderBy: { id: "asc" },
    });
    // A mesma resposta para "não existe" e "apelido errado".
    if (!rows.length || !surnameMatches(rows, validation.data.surname)) {
      return notFound();
    }
    return Response.json(groupReservation(rows));
  } catch (error) {
    console.error("KIOSK RESERVATION GET ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar a reserva." },
      { status: 500 }
    );
  }
}

// Atualiza os dados dos hóspedes da reserva (check-in).
export async function PUT(request) {
  const auth = await authenticateKiosk(request, { requiredFeatures: ["checkin"] });
  if (auth.response) return auth.response;

  const body = await request.json().catch(() => null);
  const validation = validateReservationUpdate(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }
  const { reservationNumber, guests } = validation.data;

  try {
    const existing = await prisma.guestsCheckinsReservations.findMany({
      where: { reservation_number: reservationNumber },
      select: { id: true },
    });
    if (!existing.length) return notFound();

    const allowedIds = new Set(existing.map((row) => row.id));
    if (guests.some((guest) => !allowedIds.has(guest.id))) {
      return Response.json(
        { error: "Um ou mais hóspedes não pertencem a esta reserva." },
        { status: 400 }
      );
    }

    const updatedAt = new Date();
    await prisma.$transaction(async (transaction) => {
      for (const guest of guests) {
        await transaction.guestsCheckinsReservations.update({
          where: { id: guest.id },
          data: { ...guest.data, updated_at: updatedAt },
        });
      }
    });

    const rows = await prisma.guestsCheckinsReservations.findMany({
      where: { reservation_number: reservationNumber },
      orderBy: { id: "asc" },
    });
    return Response.json(groupReservation(rows));
  } catch (error) {
    console.error("KIOSK RESERVATION UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível atualizar a reserva." },
      { status: 500 }
    );
  }
}
