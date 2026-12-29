import { prisma } from "@/lib/prisma";
import { authenticateKiosk } from "@/lib/kioskAuth";
import { getDoctypeOptions } from "@/lib/kioskGuestOptions.mjs";

// Tipos de documento para a ficha do hóspede do kiosk (GET ?lang=pt; outro idioma usa inglês).
// Responde com um array [{ value, label }], ou [] se não houver opções nesse idioma.
export async function GET(request) {
  const auth = await authenticateKiosk(request, { requiredFeatures: ["checkin"] });
  if (auth.response) return auth.response;

  try {
    const lang = new URL(request.url).searchParams.get("lang");
    return Response.json(await getDoctypeOptions(prisma, lang));
  } catch (error) {
    console.error("KIOSK DOCTYPE ERROR:", error);
    return Response.json(
      { error: "Não foi possível obter os tipos de documento." },
      { status: 500 }
    );
  }
}
