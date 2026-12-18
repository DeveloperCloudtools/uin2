import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { canActivateKiosk, serializeKiosk, validateKiosk } from "@/lib/kiosks.mjs";
import { getKioskQuota, kioskInclude, parseId } from "@/lib/kioskData";

const notFound = () =>
  Response.json({ error: "Kiosk não encontrado." }, { status: 404 });

export async function GET(_request, context) {
  const { id } = await context.params;
  const kioskId = parseId(id);
  if (!kioskId) return notFound();

  try {
    const kiosk = await prisma.kiosks.findUnique({
      where: { kiosk_id: kioskId },
      include: kioskInclude,
    });
    return kiosk ? Response.json(serializeKiosk(kiosk)) : notFound();
  } catch (error) {
    console.error("KIOSK GET ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar o kiosk." },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  const { id } = await context.params;
  const kioskId = parseId(id);
  if (!kioskId) return notFound();

  const body = await request.json().catch(() => null);
  const validation = validateKiosk(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }
  const { kiosk, pin, peripherals, features } = validation.data;

  try {
    const current = await prisma.kiosks.findUnique({
      where: { kiosk_id: kioskId },
      select: { property_id: true, is_active: true },
    });
    if (!current) return notFound();

    // Ativar um kiosk inativo conta para o limite da propriedade.
    if (kiosk.is_active && !current.is_active) {
      const quota = await getKioskQuota(current.property_id);
      if (!quota || !canActivateKiosk(quota.active_count, quota.quantity)) {
        return Response.json(
          {
            error: `A propriedade só permite ${quota?.quantity ?? 0} kiosk(s) ativo(s).`,
            code: "KIOSK_LIMIT_EXCEEDED",
          },
          { status: 400 }
        );
      }
    }

    const pinHash = pin ? await bcrypt.hash(pin, 10) : null;
    const updated = await prisma.$transaction(async (transaction) => {
      await transaction.kioskPeripherals.deleteMany({ where: { kiosk_id: kioskId } });
      await transaction.kioskFeatures.deleteMany({ where: { kiosk_id: kioskId } });
      if (peripherals.length) {
        await transaction.kioskPeripherals.createMany({
          data: peripherals.map((row) => ({ ...row, kiosk_id: kioskId })),
        });
      }
      if (features.length) {
        await transaction.kioskFeatures.createMany({
          data: features.map((feature_key) => ({ kiosk_id: kioskId, feature_key })),
        });
      }
      return transaction.kiosks.update({
        where: { kiosk_id: kioskId },
        data: { ...kiosk, ...(pinHash ? { pin_hash: pinHash } : {}) },
        include: kioskInclude,
      });
    });

    return Response.json(serializeKiosk(updated));
  } catch (error) {
    if (error?.code === "P2025") return notFound();
    console.error("KIOSK UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível guardar o kiosk." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, context) {
  const { id } = await context.params;
  const kioskId = parseId(id);
  if (!kioskId) return notFound();

  try {
    await prisma.kiosks.delete({ where: { kiosk_id: kioskId } });
    return Response.json({ success: true });
  } catch (error) {
    if (error?.code === "P2025") return notFound();
    console.error("KIOSK DELETE ERROR:", error);
    return Response.json(
      { error: "Não foi possível eliminar o kiosk." },
      { status: 500 }
    );
  }
}
