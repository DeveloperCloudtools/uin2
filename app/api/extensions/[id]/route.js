import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { validateExtension } from "@/lib/extensions.mjs";

// Não existe DELETE: as extensões apenas são desativadas.
export async function PUT(request, context) {
  const session = await getServerSession(authOptions);
  if (session?.user?.isSuperAdmin !== true) {
    return Response.json(
      { error: "Acesso reservado a SuperAdmin." },
      { status: 403 }
    );
  }

  const { id: rawId } = await context.params;
  const extensionId = Number(rawId);
  if (!Number.isSafeInteger(extensionId) || extensionId <= 0) {
    return Response.json({ error: "Extensão inválida." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const validation = validateExtension(body);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  try {
    const extension = await prisma.extensions.update({
      where: { extension_id: extensionId },
      data: validation.data,
    });
    return Response.json(extension);
  } catch (error) {
    if (error?.code === "P2025") {
      return Response.json(
        { error: "Extensão não encontrada." },
        { status: 404 }
      );
    }
    if (error?.code === "P2002") {
      return Response.json(
        { error: "Já existe uma extensão com esse nome." },
        { status: 409 }
      );
    }
    console.error("EXTENSION UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível guardar a extensão." },
      { status: 500 }
    );
  }
}
