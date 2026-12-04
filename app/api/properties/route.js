import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const properties = await prisma.properties.findMany({
      orderBy: { property_id: "asc" },
    });

    return Response.json(properties);
  } catch (error) {
    console.error("PROPERTY LIST ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar as propriedades." },
      { status: 500 }
    );
  }
}
