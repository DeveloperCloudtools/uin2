import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const property = await prisma.properties.findFirst({
      orderBy: { property_id: "asc" },
      select: { plan_id: true },
    });

    if (property?.plan_id == null) {
      return Response.json([]);
    }

    const planPermissions = await prisma.planPermissions.findMany({
      where: { plan_id: property.plan_id },
      select: {
        permission_id: true,
        can_insert: true,
        can_edit: true,
        can_delete: true,
      },
    });

    return Response.json(planPermissions);
  } catch (error) {
    console.error("CURRENT PLAN PERMISSIONS ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar as permissões do plano." },
      { status: 500 }
    );
  }
}
