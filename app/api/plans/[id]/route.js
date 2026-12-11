import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

function validatePlan(body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const currency =
    typeof body.currency === "string" ? body.currency.trim().toUpperCase() : "";
  const price =
    body.price === "" || body.price == null ? null : Number(body.price);
  const displayOrder = Number(body.display_order);

  if (!name || name.length > 50) {
    return { error: "O nome do plano é obrigatório e deve ter até 50 caracteres." };
  }
  if (description.length > 65535) {
    return { error: "A descrição do plano é demasiado longa." };
  }
  if (
    price !== null &&
    (!Number.isFinite(price) || price < 0 || price > 99999999.99)
  ) {
    return { error: "Indique um preço válido." };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { error: "A moeda deve ter três letras." };
  }
  if (
    !Number.isSafeInteger(displayOrder) ||
    displayOrder < 0
  ) {
    return { error: "Indique uma ordem de apresentação válida." };
  }
  if (typeof body.is_active !== "boolean") {
    return { error: "Indique se o plano está ativo." };
  }

  return {
    data: {
      name,
      description: description || null,
      price,
      currency,
      is_active: body.is_active,
      display_order: displayOrder,
    },
  };
}

function validatePermissions(value) {
  if (!Array.isArray(value)) {
    return { error: "A lista de permissões do plano é inválida." };
  }

  const seen = new Set();
  for (const permission of value) {
    if (
      !Number.isSafeInteger(permission?.permission_id) ||
      permission.permission_id <= 0 ||
      typeof permission.can_insert !== "boolean" ||
      typeof permission.can_edit !== "boolean" ||
      typeof permission.can_delete !== "boolean" ||
      seen.has(permission.permission_id)
    ) {
      return { error: "A lista de permissões do plano é inválida." };
    }
    seen.add(permission.permission_id);
  }

  return { data: value };
}

function validateConditions(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "As condições do plano são inválidas." };
  }

  const fields = ["area_limit", "outlet_limit", "menu_limit", "submenu_limit"];
  const data = {};

  for (const field of fields) {
    const rawValue = value[field];
    if (rawValue === null || rawValue === "") {
      data[field] = null;
      continue;
    }

    const limit = Number(rawValue);
    if (!Number.isSafeInteger(limit) || limit < 0 || limit > 100000) {
      return { error: "Os limites das condições devem ser números inteiros válidos." };
    }
    data[field] = limit;
  }

  return { data };
}

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.isSuperAdmin === true;
}

export async function GET(_request, context) {
  if (!(await requireSuperAdmin())) {
    return Response.json({ error: "Acesso reservado a SuperAdmin." }, { status: 403 });
  }

  const { id: rawId } = await context.params;
  const planId = Number(rawId);
  if (!Number.isSafeInteger(planId) || planId <= 0) {
    return Response.json({ error: "Plano inválido." }, { status: 400 });
  }

  try {
    const plan = await prisma.plans.findUnique({
      where: { plan_id: planId },
      include: {
        PlanPermissions: {
          select: {
            permission_id: true,
            can_insert: true,
            can_edit: true,
            can_delete: true,
          },
        },
        PlanConditions: true,
      },
    });

    if (!plan) {
      return Response.json({ error: "Plano não encontrado." }, { status: 404 });
    }

    return Response.json(plan);
  } catch (error) {
    console.error("PLAN DETAIL ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar o plano." },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  if (!(await requireSuperAdmin())) {
    return Response.json({ error: "Acesso reservado a SuperAdmin." }, { status: 403 });
  }

  const { id: rawId } = await context.params;
  const planId = Number(rawId);
  if (!Number.isSafeInteger(planId) || planId <= 0) {
    return Response.json({ error: "Plano inválido." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const planValidation = validatePlan(body);
    const permissionValidation = validatePermissions(body.permissions);
    const conditionValidation = validateConditions(body.conditions);

    if (planValidation.error) {
      return Response.json({ error: planValidation.error }, { status: 400 });
    }
    if (permissionValidation.error) {
      return Response.json(
        { error: permissionValidation.error },
        { status: 400 }
      );
    }
    if (conditionValidation.error) {
      return Response.json(
        { error: conditionValidation.error },
        { status: 400 }
      );
    }

    const permissionIds = permissionValidation.data.map(
      (permission) => permission.permission_id
    );
    const permissionCount = permissionIds.length
      ? await prisma.permissions.count({
          where: { Id: { in: permissionIds } },
        })
      : 0;

    if (permissionCount !== permissionIds.length) {
      return Response.json(
        { error: "Uma ou mais permissões selecionadas não existem." },
        { status: 400 }
      );
    }

    const updatedPlan = await prisma.$transaction(async (transaction) => {
      await transaction.plans.update({
        where: { plan_id: planId },
        data: planValidation.data,
      });
      await transaction.planPermissions.deleteMany({
        where: { plan_id: planId },
      });
      if (permissionValidation.data.length) {
        await transaction.planPermissions.createMany({
          data: permissionValidation.data.map((permission) => ({
            plan_id: planId,
            permission_id: permission.permission_id,
            can_insert: permission.can_insert,
            can_edit: permission.can_edit,
            can_delete: permission.can_delete,
          })),
        });
      }
      await transaction.planConditions.upsert({
        where: { plan_id: planId },
        create: {
          plan_id: planId,
          ...conditionValidation.data,
        },
        update: conditionValidation.data,
      });

      return transaction.plans.findUnique({
        where: { plan_id: planId },
        include: {
          PlanPermissions: {
            select: {
              permission_id: true,
              can_insert: true,
              can_edit: true,
              can_delete: true,
            },
          },
          PlanConditions: true,
        },
      });
    });

    return Response.json(updatedPlan);
  } catch (error) {
    if (error?.code === "P2025") {
      return Response.json({ error: "Plano não encontrado." }, { status: 404 });
    }
    if (error?.code === "P2002") {
      return Response.json(
        { error: "Já existe um plano com esse nome." },
        { status: 409 }
      );
    }

    console.error("PLAN UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível guardar o plano." },
      { status: 500 }
    );
  }
}
