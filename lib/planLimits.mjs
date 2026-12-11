export function hasReachedActiveLimit(activeCount, limit) {
  return limit != null && activeCount >= limit;
}

export async function validatePlanActiveLimit({
  prisma,
  limitField,
  modelName,
  idField,
  itemId,
  currentVisible,
  requestedVisible,
  isSuperAdmin,
  label,
}) {
  if (
    isSuperAdmin ||
    requestedVisible !== true ||
    currentVisible === true
  ) {
    return null;
  }

  const property = await prisma.properties.findFirst({
    orderBy: { property_id: "asc" },
    select: { plan_id: true },
  });
  if (property?.plan_id == null) return null;

  const conditions = await prisma.planConditions.findUnique({
    where: { plan_id: property.plan_id },
    select: { [limitField]: true },
  });
  const limit = conditions?.[limitField];
  if (limit == null) return null;

  const activeCount = await prisma[modelName].count({
    where: {
      visible: true,
      ...(itemId == null ? {} : { [idField]: { not: itemId } }),
    },
  });

  if (hasReachedActiveLimit(activeCount, limit)) {
    return `Atingiu o limite máximo de ${label}s para o plano atual.`;
  }

  return null;
}
