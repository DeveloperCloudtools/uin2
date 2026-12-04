import { prisma } from "@/lib/prisma";
import { validateProperty } from "@/lib/propertyValidation.mjs";

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

export async function PUT(request, context) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return Response.json(
      { error: "ID da propriedade inválido." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const validation = validateProperty(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  try {
    const property = await prisma.properties.update({
      where: { property_id: id },
      data: validation.data,
    });

    return Response.json(property);
  } catch (error) {
    if (error.code === "P2002") {
      return Response.json(
        { error: "Já existe uma propriedade com esta tag." },
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return Response.json(
        { error: "Propriedade não encontrada." },
        { status: 404 }
      );
    }

    console.error("PROPERTY UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível atualizar a propriedade." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, context) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return Response.json(
      { error: "ID da propriedade inválido." },
      { status: 400 }
    );
  }

  try {
    await prisma.properties.delete({
      where: { property_id: id },
    });

    return Response.json({ deleted: true });
  } catch (error) {
    if (error.code === "P2025") {
      return Response.json(
        { error: "Propriedade não encontrada." },
        { status: 404 }
      );
    }
    if (error.code === "P2003") {
      return Response.json(
        { error: "Não é possível eliminar a propriedade porque está a ser utilizada." },
        { status: 409 }
      );
    }

    console.error("PROPERTY DELETE ERROR:", error);
    return Response.json(
      { error: "Não foi possível eliminar a propriedade." },
      { status: 500 }
    );
  }
}
