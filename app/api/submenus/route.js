import { prisma } from "@/lib/prisma";
import { getNextOrderId, reorderRecords } from "@/lib/orderIds";

export async function GET() {
  const submenus = await prisma.submenus.findMany({
    orderBy: [{ order_id: "asc" }, { submenu_id: "asc" }],
  });
  return Response.json(submenus);
}

export async function POST(req) {
  const body = await req.json();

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
