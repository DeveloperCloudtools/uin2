import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import {
  extensionRequiresQuantity,
  validatePropertyExtensions,
} from "@/lib/extensions.mjs";
import { KIOSK_EXTENSION_CODE } from "@/lib/kiosks.mjs";

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

// Devolve as extensões ativas (e as inativas já atribuídas) com a marcação
// da propriedade. Visível para quem pode ver propriedades.
export async function GET(_request, context) {
  const { id: rawId } = await context.params;
  const propertyId = parseId(rawId);
  if (!propertyId) {
    return Response.json(
      { error: "ID da propriedade inválido." },
      { status: 400 }
    );
  }

  try {
    const [extensions, assigned] = await Promise.all([
      prisma.extensions.findMany({ orderBy: { name: "asc" } }),
      prisma.propertyExtensions.findMany({
        where: { property_id: propertyId },
        select: { extension_id: true, quantity: true },
      }),
    ]);
    const assignedQuantities = new Map(
      assigned.map((row) => [row.extension_id, row.quantity])
    );
    const assignedIds = new Set(assignedQuantities.keys());

    return Response.json(
      extensions
        .filter(
          (extension) =>
            extension.is_active || assignedIds.has(extension.extension_id)
        )
        .map((extension) => ({
          ...extension,
          checked: assignedIds.has(extension.extension_id),
          quantity: assignedQuantities.get(extension.extension_id) ?? null,
          requires_quantity: extensionRequiresQuantity(extension),
        }))
    );
  } catch (error) {
    console.error("PROPERTY EXTENSIONS LIST ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar as extensões da propriedade." },
      { status: 500 }
    );
  }
}

// Substitui as extensões da propriedade. Apenas SuperAdmin.
export async function PUT(request, context) {
  const session = await getServerSession(authOptions);
  if (session?.user?.isSuperAdmin !== true) {
    return Response.json(
      { error: "Apenas um SuperAdmin pode alterar as extensões." },
      { status: 403 }
    );
  }

  const { id: rawId } = await context.params;
  const propertyId = parseId(rawId);
  if (!propertyId) {
    return Response.json(
      { error: "ID da propriedade inválido." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  // Aceita "extensions" ([{ extension_id, quantity }]) ou "extension_ids".
  const validation = validatePropertyExtensions(
    body?.extensions ?? body?.extension_ids
  );
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }
  const selection = validation.data;
  const extensionIds = selection.map((item) => item.extension_id);

  try {
    const property = await prisma.properties.findUnique({
      where: { property_id: propertyId },
      select: { property_id: true },
    });
    if (!property) {
      return Response.json(
        { error: "Propriedade não encontrada." },
        { status: 404 }
      );
    }

    const selectedExtensions = extensionIds.length
      ? await prisma.extensions.findMany({
          where: { extension_id: { in: extensionIds } },
        })
      : [];
    if (selectedExtensions.length !== extensionIds.length) {
      return Response.json(
        { error: "Uma ou mais extensões selecionadas não existem." },
        { status: 400 }
      );
    }

    const extensionsById = new Map(
      selectedExtensions.map((extension) => [extension.extension_id, extension])
    );
    for (const item of selection) {
      const extension = extensionsById.get(item.extension_id);
      if (extensionRequiresQuantity(extension) && !item.quantity) {
        return Response.json(
          { error: `Indique a quantidade para a extensão ${extension.name}.` },
          { status: 400 }
        );
      }
      if (!extensionRequiresQuantity(extension)) item.quantity = null;
    }

    // Não deixar a quantidade de kiosks abaixo dos kiosks ativos.
    const kioskSelection = selection.find(
      (item) => extensionsById.get(item.extension_id)?.code === KIOSK_EXTENSION_CODE
    );
    const activeKiosks = await prisma.kiosks.count({
      where: { property_id: propertyId, is_active: true },
    });
    const allowedKiosks = kioskSelection?.quantity ?? 0;
    if (activeKiosks > allowedKiosks) {
      return Response.json(
        {
          error: `A propriedade tem ${activeKiosks} kiosk(s) ativo(s). Desative kiosks antes de reduzir a quantidade para ${allowedKiosks}.`,
        },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.propertyExtensions.deleteMany({
        where: { property_id: propertyId },
      });
      if (selection.length) {
        await transaction.propertyExtensions.createMany({
          data: selection.map((item) => ({
            property_id: propertyId,
            extension_id: item.extension_id,
            quantity: item.quantity,
          })),
        });
      }
    });

    return Response.json({ extensions: selection });
  } catch (error) {
    console.error("PROPERTY EXTENSIONS UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível guardar as extensões da propriedade." },
      { status: 500 }
    );
  }
}
