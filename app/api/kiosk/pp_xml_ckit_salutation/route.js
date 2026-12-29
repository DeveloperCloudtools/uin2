import { prisma } from "@/lib/prisma";
import { authenticateKiosk } from "@/lib/kioskAuth";
import { getSalutationOptions } from "@/lib/kioskGuestOptions.mjs";

// Tratamentos para a ficha do hóspede do kiosk (GET ?lang=pt; outro idioma usa inglês).
// Responde com um array [{ value, label }], ou [] se não houver opções nesse idioma.
export async function GET(request) {
  const auth = await authenticateKiosk(request, { requiredFeatures: ["checkin"] });
  if (auth.response) return auth.response;

  try {
    const lang = new URL(request.url).searchParams.get("lang");
    return Response.json(await getSalutationOptions(prisma, lang));
  } catch (error) {
    console.error("KIOSK SALUTATION ERROR:", error);
    return Response.json(
      { error: "Não foi possível obter os tratamentos." },
      { status: 500 }
    );
  }
}
