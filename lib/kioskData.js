import { prisma } from "@/lib/prisma";
import { KIOSK_EXTENSION_CODE } from "@/lib/kiosks.mjs";

export const kioskInclude = {
  KioskPeripherals: { orderBy: { peripheral_type: "asc" } },
  KioskFeatures: { orderBy: { feature_key: "asc" } },
};

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

// Propriedades com a extensão Kiosk, com a quantidade e os kiosks ativos.
export async function getKioskQuotas(client = prisma) {
  const extension = await client.extensions.findUnique({
    where: { code: KIOSK_EXTENSION_CODE },
    select: { extension_id: true, is_active: true },
  });
  if (!extension) return [];

  const [assignments, activeCounts] = await Promise.all([
    client.propertyExtensions.findMany({
      where: { extension_id: extension.extension_id },
      include: {
        Properties: {
          select: { property_id: true, property_name: true, property_tag: true },
        },
      },
      orderBy: { property_id: "asc" },
    }),
    client.kiosks.groupBy({
      by: ["property_id"],
      where: { is_active: true },
      _count: { _all: true },
    }),
  ]);
  const activeByProperty = new Map(
    activeCounts.map((row) => [row.property_id, row._count._all])
  );

  return assignments.map((row) => ({
    property_id: row.property_id,
    property_name: row.Properties.property_name,
    property_tag: row.Properties.property_tag,
    quantity: extension.is_active ? row.quantity ?? 0 : 0,
    active_count: activeByProperty.get(row.property_id) ?? 0,
  }));
}

export async function getKioskQuota(propertyId, client = prisma) {
  const quotas = await getKioskQuotas(client);
  return quotas.find((quota) => quota.property_id === propertyId) ?? null;
}

// Estado da extensão Kiosk na propriedade: se está ativa, a quantidade
// e os primeiros kiosks ativos (por kiosk_id) que cabem nessa quantidade.
export async function getPropertyKioskAccess(propertyId, client = prisma) {
  const assignment = await client.propertyExtensions.findFirst({
    where: {
      property_id: propertyId,
      Extensions: { code: KIOSK_EXTENSION_CODE, is_active: true },
    },
    select: { quantity: true },
  });
  if (!assignment) {
    return { hasExtension: false, quantity: 0, activeKioskIds: [] };
  }

  const quantity = assignment.quantity ?? 0;
  const activeKiosks =
    quantity > 0
      ? await client.kiosks.findMany({
          where: { property_id: propertyId, is_active: true },
          select: { kiosk_id: true },
          orderBy: { kiosk_id: "asc" },
          take: quantity,
        })
      : [];

  return {
    hasExtension: true,
    quantity,
    activeKioskIds: activeKiosks.map((row) => row.kiosk_id),
  };
}
