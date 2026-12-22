import { prisma } from "@/lib/prisma";
import { authenticateKiosk } from "@/lib/kioskAuth";
import { serializeKiosk } from "@/lib/kiosks.mjs";

// Configuração do kiosk: settings, periféricos, funcionalidades, idiomas e aparência.
export async function GET(request) {
  const auth = await authenticateKiosk(request);
  if (auth.response) return auth.response;

  try {
    const [property, languages, personalize] = await Promise.all([
      prisma.properties.findUnique({
        where: { property_id: auth.kiosk.property_id },
        select: {
          property_id: true,
          property_tag: true,
          property_name: true,
          hotel_name: true,
          hotel_phone: true,
          hotel_email: true,
        },
      }),
      prisma.languages.findMany({ orderBy: { lang_order: "asc" } }),
      prisma.personalize.findFirst({
        select: {
          primary_color: true,
          secondary_color: true,
          background_color: true,
          foreground_color: true,
          background_image: true,
          logo: true,
          icon_color: true,
          card_text_font: true,
        },
      }),
    ]);

    const kiosk = serializeKiosk(auth.kiosk);
    delete kiosk.has_pin;

    return Response.json({
      kiosk,
      property,
      languages,
      personalize,
    });
  } catch (error) {
    console.error("KIOSK CONFIG ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar a configuração do kiosk." },
      { status: 500 }
    );
  }
}
