import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const plans = await prisma.plans.findMany({
      orderBy: [{ display_order: "asc" }, { plan_id: "asc" }],
      select: {
        plan_id: true,
        name: true,
        description: true,
        price: true,
        currency: true,
        is_active: true,
        display_order: true,
        created_at: true,
        updated_at: true,
      },
    });

    return Response.json(plans);
  } catch (error) {
    console.error("PLAN LIST ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar os planos." },
      { status: 500 }
    );
  }
}
