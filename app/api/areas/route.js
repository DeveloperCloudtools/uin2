import { prisma } from "@/lib/prisma";
import { getNextOrderId, reorderRecords } from "@/lib/orderIds";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { validatePlanActiveLimit } from "@/lib/planLimits.mjs";

// GET all
export async function GET() {
  const data = await prisma.Areas.findMany({
    orderBy: [{ order_id: "asc" }, { area_id: "asc" }],
  });
  return Response.json(data);
}

// CREATE
export async function POST(req) {
  const body = await req.json();
  const session = await getServerSession(authOptions);
  const limitError = await validatePlanActiveLimit({
    prisma,
    limitField: "area_limit",
    modelName: "Areas",
    idField: "area_id",
    currentVisible: false,
    requestedVisible: true,
    isSuperAdmin: session?.user?.isSuperAdmin === true,
    label: "área",
  });
  if (limitError) {
    return Response.json(
      { error: limitError, code: "PLAN_LIMIT_EXCEEDED" },
      { status: 400 }
    );
  }

  const created = await prisma.Areas.create({
    data: {
      area_name1: body.area_name1 || null,
      area_name2: body.area_name2 || null,
      area_name3: body.area_name3 || null,
      area_name4: body.area_name4 || null,
      area_name5: body.area_name5 || null,
      visible: true,
      area_card_background: body.area_card_background || null,
      order_id: await getNextOrderId(prisma.Areas),
    },
  });

  return Response.json(created);
}

export async function PUT(req) {
  try {
    const body = await req.json();
    const result = await reorderRecords(prisma, "Areas", "area_id", body.ids);

    if (result.error) {
      return Response.json({ error: result.error }, { status: 400 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Erro ao ordenar áreas." },
      { status: 500 }
    );
  }
}