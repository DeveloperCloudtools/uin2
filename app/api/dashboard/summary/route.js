import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

function getStatusCounts(groups, field) {
  return groups.reduce(
    (counts, group) => {
      const status = String(group[field] ?? "")
        .trim()
        .toLowerCase();
      const count = group._count._all;

      if (status === "1" || status === "novo") {
        counts.new += count;
      } else if (
        status === "2" ||
        status === "em progresso" ||
        status === "em_progresso"
      ) {
        counts.inProgress += count;
      }

      return counts;
    },
    { new: 0, inProgress: 0 }
  );
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.name?.trim()) {
      return Response.json({ error: "Não autenticado." }, { status: 401 });
    }

    const [orders, tableReservations, serviceReservations] = await Promise.all([
      prisma.orders.groupBy({
        by: ["order_status"],
        _count: { _all: true },
      }),
      prisma.reservations.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.reservationsServices.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    return Response.json({
      orders: getStatusCounts(orders, "order_status"),
      tableReservations: getStatusCounts(tableReservations, "status"),
      serviceReservations: getStatusCounts(serviceReservations, "status"),
    });
  } catch (error) {
    console.error("Não foi possível carregar os contadores da dashboard:", error);
    return Response.json(
      { error: "Não foi possível carregar os contadores da dashboard." },
      { status: 500 }
    );
  }
}
