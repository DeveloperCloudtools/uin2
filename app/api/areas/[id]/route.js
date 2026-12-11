import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { validatePlanActiveLimit } from "@/lib/planLimits.mjs";

// UPDATE
export async function PUT(req, context) {
  const params = await context.params;
  const id = Number(params.id);

  const body = await req.json();
  const existing = await prisma.Areas.findUnique({
    where: { area_id: id },
    select: { visible: true },
  });
  if (!existing) {
    return Response.json({ error: "Área não encontrada." }, { status: 404 });
  }
  const session = await getServerSession(authOptions);
  const limitError = await validatePlanActiveLimit({
    prisma,
    limitField: "area_limit",
    modelName: "Areas",
    idField: "area_id",
    itemId: id,
    currentVisible: existing.visible,
    requestedVisible: body.visible,
    isSuperAdmin: session?.user?.isSuperAdmin === true,
    label: "área",
  });
  if (limitError) {
    return Response.json(
      { error: limitError, code: "PLAN_LIMIT_EXCEEDED" },
      { status: 400 }
    );
  }

  const updated = await prisma.Areas.update({
    where: { area_id: id },
    data: {
      area_name1: body.area_name1,
      area_name2: body.area_name2,
      area_name3: body.area_name3,
      area_name4: body.area_name4,
      area_name5: body.area_name5,
      visible: body.visible,
      area_card_background: body.area_card_background || null,
    },
  });

  return Response.json(updated);
}

// DELETE
export async function DELETE(req, context) {
  const params = await context.params;

  await prisma.Areas.delete({
    where: { area_id: Number(params.id) },
  });

  return Response.json({ ok: true });
}