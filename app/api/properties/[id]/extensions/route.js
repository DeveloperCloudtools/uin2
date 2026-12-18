import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { validateExtensionIds } from "@/lib/extensions.mjs";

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
        select: { extension_id: true },
      }),
    ]);
    const assignedIds = new Set(assigned.map((row) => row.extension_id));

    return Response.json(
      extensions
        .filter(
          (extension) =>
            extension.is_active || assignedIds.has(extension.extension_id)
        )
        .map((extension) => ({
          ...extension,
          checked: assignedIds.has(extension.extension_id),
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
  const validation = validateExtensionIds(body?.extension_ids);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }
  const extensionIds = validation.data;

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

    const existingCount = extensionIds.length
      ? await prisma.extensions.count({
          where: { extension_id: { in: extensionIds } },
        })
      : 0;
    if (existingCount !== extensionIds.length) {
      return Response.json(
        { error: "Uma ou mais extensões selecionadas não existem." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.propertyExtensions.deleteMany({
        where: { property_id: propertyId },
      });
      if (extensionIds.length) {
        await transaction.propertyExtensions.createMany({
          data: extensionIds.map((extensionId) => ({
            property_id: propertyId,
            extension_id: extensionId,
          })),
        });
      }
    });

    return Response.json({ extension_ids: extensionIds });
  } catch (error) {
    console.error("PROPERTY EXTENSIONS UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível guardar as extensões da propriedade." },
      { status: 500 }
    );
  }
}
