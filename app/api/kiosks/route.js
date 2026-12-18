import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import {
  buildKioskTag,
  canActivateKiosk,
  generateApiKey,
  hashApiKey,
  normalizeTagPrefix,
  serializeKiosk,
  validateKiosk,
} from "@/lib/kiosks.mjs";
import { getKioskQuota, getKioskQuotas, kioskInclude, parseId } from "@/lib/kioskData";

export async function GET() {
  try {
    const [kiosks, properties] = await Promise.all([
      prisma.kiosks.findMany({
        include: kioskInclude,
        orderBy: [{ property_id: "asc" }, { kiosk_tag: "asc" }],
      }),
      getKioskQuotas(),
    ]);
    const now = Date.now();
    return Response.json({
      kiosks: kiosks.map((kiosk) => serializeKiosk(kiosk, now)),
      properties,
    });
  } catch (error) {
    console.error("KIOSK LIST ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar os kiosks." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const validation = validateKiosk(body, { isCreate: true });
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }
  const propertyId = parseId(body?.property_id);
  if (!propertyId) {
    return Response.json({ error: "Indique a propriedade." }, { status: 400 });
  }

  const { kiosk, pin, peripherals, features } = validation.data;

  try {
    const quota = await getKioskQuota(propertyId);
    if (!quota || quota.quantity <= 0) {
      return Response.json(
        { error: "A propriedade não tem a extensão Kiosk ativa." },
        { status: 400 }
      );
    }
    if (kiosk.is_active && !canActivateKiosk(quota.active_count, quota.quantity)) {
      return Response.json(
        {
          error: `A propriedade só permite ${quota.quantity} kiosk(s) ativo(s).`,
          code: "KIOSK_LIMIT_EXCEEDED",
        },
        { status: 400 }
      );
    }

    const prefix = normalizeTagPrefix(quota.property_tag);
    const existing = await prisma.kiosks.findMany({
      where: { kiosk_tag: { startsWith: `${prefix}-K` } },
      select: { kiosk_tag: true },
    });
    const kioskTag = buildKioskTag(
      quota.property_tag,
      existing.map((row) => row.kiosk_tag)
    );

    const apiKey = generateApiKey();
    const created = await prisma.kiosks.create({
      data: {
        ...kiosk,
        property_id: propertyId,
        kiosk_tag: kioskTag,
        pin_hash: await bcrypt.hash(pin, 10),
        api_key_hash: hashApiKey(apiKey),
        KioskPeripherals: { create: peripherals },
        KioskFeatures: {
          create: features.map((feature_key) => ({ feature_key })),
        },
      },
      include: kioskInclude,
    });

    // A chave só é devolvida nesta resposta.
    return Response.json(
      { kiosk: serializeKiosk(created), api_key: apiKey },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === "P2002") {
      return Response.json(
        { error: "Já existe um kiosk com esta tag. Tente novamente." },
        { status: 409 }
      );
    }
    console.error("KIOSK CREATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível criar o kiosk." },
      { status: 500 }
    );
  }
}
