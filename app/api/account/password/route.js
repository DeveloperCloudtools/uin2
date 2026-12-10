import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isSuperAdminUser } from "@/lib/backendAccess.mjs";
import { prisma } from "@/lib/prisma";

export async function PUT(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const userId = Number(body.user_id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return Response.json(
      { error: "ID de utilizador inválido." },
      { status: 400 }
    );
  }

  const isSelf = Number(session.user.id) === userId;
  const isAdmin = session.user.isAdmin === true;
  const isSuperAdmin = session.user.isSuperAdmin === true;
  if (!isSelf && !isAdmin && !isSuperAdmin) {
    return Response.json(
      { error: "Só pode alterar a sua própria palavra-passe." },
      { status: 403 }
    );
  }

  const currentPassword = body.current_password;
  const newPassword = body.new_password;
  const confirmPassword = body.confirm_password;
  if (typeof currentPassword !== "string" || !currentPassword) {
    return Response.json(
      { error: "Introduza a palavra-passe atual." },
      { status: 400 }
    );
  }

  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  ) {
    return Response.json(
      {
        error:
          "A palavra-passe nova deve ter pelo menos 8 caracteres e no máximo 72 bytes.",
      },
      { status: 400 }
    );
  }

  if (typeof confirmPassword !== "string") {
    return Response.json(
      { error: "Confirme a nova palavra-passe." },
      { status: 400 }
    );
  }

  if (newPassword !== confirmPassword) {
    return Response.json(
      { error: "As novas palavras-passe não coincidem." },
      { status: 400 }
    );
  }

  if (newPassword === currentPassword) {
    return Response.json(
      { error: "A nova palavra-passe deve ser diferente da atual." },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.users.findUnique({
      where: { user_id: userId },
      select: {
        user_id: true,
        username: true,
        password: true,
        user_type_id: true,
      },
    });

    if (!user) {
      return Response.json(
        { error: "Utilizador BO não encontrado." },
        { status: 404 }
      );
    }

    if (user.user_type_id != null && !isSuperAdmin) {
      const role = await prisma.usersBOType.findUnique({
        where: { userBOTypeID: user.user_type_id },
        select: { userName: true },
      });
      if (isSuperAdminUser({ ...user, roleName: role?.userName })) {
        return Response.json(
          {
            error:
              "Apenas um SuperAdmin pode alterar a palavra-passe desta conta.",
          },
          { status: 403 }
        );
      }
    } else if (isSuperAdminUser(user) && !isSuperAdmin) {
      return Response.json(
        {
          error:
            "Apenas um SuperAdmin pode alterar a palavra-passe desta conta.",
        },
        { status: 403 }
      );
    }

    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return Response.json(
        { error: "A palavra-passe atual está incorreta." },
        { status: 400 }
      );
    }

    if (await bcrypt.compare(newPassword, user.password)) {
      return Response.json(
        { error: "A nova palavra-passe deve ser diferente da atual." },
        { status: 400 }
      );
    }

    const password = await bcrypt.hash(newPassword, 12);
    await prisma.users.update({
      where: { user_id: userId },
      data: { password },
    });

    return Response.json({ updated: true });
  } catch (error) {
    console.error("BO USER PASSWORD UPDATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível atualizar a palavra-passe." },
      { status: 500 }
    );
  }
}
