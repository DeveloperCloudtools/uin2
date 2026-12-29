import { prisma } from "@/lib/prisma";
import { authenticateKiosk } from "@/lib/kioskAuth";
import { getCountryOptions } from "@/lib/kioskGuestOptions.mjs";

// Países para a ficha do hóspede do kiosk (país, país de nascimento e nacionalidade).
// Responde com um array [{ value, label }], igual em todos os idiomas.
export async function GET(request) {
  const auth = await authenticateKiosk(request, { requiredFeatures: ["checkin"] });
  if (auth.response) return auth.response;

  try {
    return Response.json(await getCountryOptions(prisma));
  } catch (error) {
    console.error("KIOSK COUNTRY ERROR:", error);
    return Response.json(
      { error: "Não foi possível obter os países." },
      { status: 500 }
    );
  }
}
