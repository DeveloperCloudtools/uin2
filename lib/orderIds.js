export async function getNextOrderId(model) {
  const result = await model.aggregate({
    _max: { order_id: true },
  });

  return (result._max.order_id ?? 0) + 1;
}

export async function reorderRecords(prisma, modelName, idField, ids) {
  if (
    !Array.isArray(ids) ||
    ids.some((id) => !Number.isInteger(id) || id <= 0) ||
    new Set(ids).size !== ids.length
  ) {
    return { error: "A lista de IDs para ordenar é inválida." };
  }

  return prisma.$transaction(async (transaction) => {
    const model = transaction[modelName];
    const records = await model.findMany({
      select: { [idField]: true },
    });
    const existingIds = new Set(records.map((record) => record[idField]));

    if (
      records.length !== ids.length ||
      ids.some((id) => !existingIds.has(id))
    ) {
      return { error: "A lista foi alterada. Atualize a página e tente novamente." };
    }

    for (const [index, id] of ids.entries()) {
      await model.update({
        where: { [idField]: id },
        data: { order_id: index + 1 },
      });
    }

    return { ok: true };
  });
}
