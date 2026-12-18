import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { validateExtension } from "@/lib/extensions.mjs";

async function isSuperAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.isSuperAdmin === true;
}

const forbidden = () =>
  Response.json({ error: "Acesso reservado a SuperAdmin." }, { status: 403 });

export async function GET() {
  if (!(await isSuperAdmin())) return forbidden();

  try {
    const extensions = await prisma.extensions.findMany({
      orderBy: { name: "asc" },
    });
    return Response.json(extensions);
  } catch (error) {
    console.error("EXTENSION LIST ERROR:", error);
    return Response.json(
      { error: "Não foi possível carregar as extensões." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  if (!(await isSuperAdmin())) return forbidden();

  const body = await request.json().catch(() => null);
  const validation = validateExtension(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  try {
    const extension = await prisma.extensions.create({
      data: validation.data,
    });
    return Response.json(extension, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return Response.json(
        { error: "Já existe uma extensão com esse nome." },
        { status: 409 }
      );
    }
    console.error("EXTENSION CREATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível criar a extensão." },
      { status: 500 }
    );
  }
}
