import { prisma } from "@/lib/prisma";
import { getNextOrderId, reorderRecords } from "@/lib/orderIds";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { validatePlanActiveLimit } from "@/lib/planLimits.mjs";

export async function GET() {
  const submenus = await prisma.submenus.findMany({
    orderBy: [{ order_id: "asc" }, { submenu_id: "asc" }],
  });
  return Response.json(submenus);
}

export async function POST(req) {
  const body = await req.json();
  const session = await getServerSession(authOptions);
  const limitError = await validatePlanActiveLimit({
    prisma,
    limitField: "submenu_limit",
    modelName: "Submenus",
    idField: "submenu_id",
    currentVisible: false,
    requestedVisible: true,
    isSuperAdmin: session?.user?.isSuperAdmin === true,
    label: "submenu",
  });
  if (limitError) {
    return Response.json(
      { error: limitError, code: "PLAN_LIMIT_EXCEEDED" },
      { status: 400 }
    );
  }

  const created = await prisma.submenus.create({
    data: {
      menu_id: body.menu_id ? Number(body.menu_id) : null,
      submenu_name1: body.submenu_name1 || null,
      submenu_name2: body.submenu_name2 || null,
      submenu_name3: body.submenu_name3 || null,
      submenu_name4: body.submenu_name4 || null,
      submenu_name5: body.submenu_name5 || null,
      visible: true,
      submenu_card_background: body.submenu_card_background || null,
      order_id: await getNextOrderId(prisma.submenus),
    },
  });

  return Response.json(created);
}

export async function PUT(req) {
  try {
    const body = await req.json();
    const result = await reorderRecords(
      prisma,
      "submenus",
      "submenu_id",
      body.ids
    );

    if (result.error) {
      return Response.json({ error: result.error }, { status: 400 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Erro ao ordenar submenus." },
      { status: 500 }
    );
  }
}
