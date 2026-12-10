import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import {
  validateProperty,
  validatePropertyPlan,
} from "@/lib/propertyValidation.mjs";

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
  const includesPlanFields =
    body != null &&
    typeof body === "object" &&
    (Object.prototype.hasOwnProperty.call(body, "plan_id") ||
      Object.prototype.hasOwnProperty.call(body, "plan_expiration_date"));
  if (includesPlanFields) {
    const session = await getServerSession(authOptions);
    if (session?.user?.isSuperAdmin !== true) {
      return Response.json(
        {
          error:
            "Apenas um SuperAdmin pode adicionar ou alterar o plano e a validade.",
        },
        { status: 403 }
      );
    }
  }

  const validation = validateProperty(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  try {
    let data = validation.data;
    if (includesPlanFields) {
      const planValidation = validatePropertyPlan(body);
      if (planValidation.error) {
        return Response.json(
          { error: planValidation.error },
          { status: 400 }
        );
      }

      if (planValidation.data.plan_id !== null) {
        const plan = await prisma.plans.findUnique({
          where: { plan_id: planValidation.data.plan_id },
          select: { plan_id: true },
        });
        if (!plan) {
          return Response.json(
            { error: "O plano selecionado não existe." },
            { status: 400 }
          );
        }
      }

      data = { ...data, ...planValidation.data };
    }

    const property = await prisma.properties.update({
      where: { property_id: id },
      data,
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
