
import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import {
  hasAnyPermission,
  isSuperAdminRoleName,
  isSuperAdminUsername,
} from "@/lib/backendAccess.mjs";
import {
  exceedsPlanExpirationDate,
  isExpirationDateExpired,
  parseExpirationDate,
} from "@/lib/userExpiration.mjs";
import { prisma } from "@/lib/prisma";

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (
    !hasAnyPermission(session.user, [
      { permissionKey: "usersbo", action: "insert" },
    ])
  ) {
    return Response.json(
      { error: "Sem permissões para criar utilizadores BO." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Dados do utilizador inválidos." }, { status: 400 });
  }

  const username =
    typeof body.username === "string" ? body.username.trim() : "";
  if (!username || username.length > 100) {
    return Response.json(
      { error: "O nome de utilizador é obrigatório e deve ter até 100 caracteres." },
      { status: 400 }
    );
  }

  if (
    typeof body.password !== "string" ||
    body.password.length < 8 ||
    Buffer.byteLength(body.password, "utf8") > 72
  ) {
    return Response.json(
      { error: "A palavra-passe deve ter pelo menos 8 caracteres e no máximo 72 bytes." },
      { status: 400 }
    );
  }

  const roleId = Number(body.user_type_id);
  if (!Number.isSafeInteger(roleId) || roleId <= 0) {
    return Response.json({ error: "Selecione uma role válida." }, { status: 400 });
  }

  let expiredAt;
  try {
    expiredAt = parseExpirationDate(body.expired_at);
  } catch {
    return Response.json(
      { error: "A data de expiração é inválida." },
      { status: 400 }
    );
  }
  if (isExpirationDateExpired(expiredAt)) {
    return Response.json(
      {
        error:
          "Não pode criar um utilizador ativo cuja data de expiração já chegou ou passou.",
      },
      { status: 400 }
    );
  }

  try {
    const [existingUser, role, property] = await Promise.all([
      prisma.users.findFirst({
        where: { username },
        select: { user_id: true },
      }),
      prisma.usersBOType.findUnique({
        where: { userBOTypeID: roleId },
        select: { userBOTypeID: true, userName: true },
      }),
      prisma.properties.findFirst({
        orderBy: { property_id: "asc" },
        select: { plan_expiration_date: true },
      }),
    ]);

    if (existingUser) {
      return Response.json(
        { error: "Já existe um utilizador com este nome." },
        { status: 409 }
      );
    }

    if (!role) {
      return Response.json({ error: "A role selecionada não existe." }, { status: 400 });
    }

    if (
      exceedsPlanExpirationDate(expiredAt, property?.plan_expiration_date)
    ) {
      return Response.json(
        {
          error:
            "A data de expiração do utilizador não pode ultrapassar a validade do plano da propriedade.",
        },
        { status: 400 }
      );
    }

    if (
      session.user.isSuperAdmin !== true &&
      (isSuperAdminRoleName(role.userName) || isSuperAdminUsername(username))
    ) {
      return Response.json(
        { error: "Apenas um SuperAdmin pode criar utilizadores SuperAdmin." },
        { status: 403 }
      );
    }

    const password = await bcrypt.hash(body.password, 12);
    const user = await prisma.users.create({
      data: {
        username,
        password,
        type: 1,
        user_type_id: roleId,
        active: true,
        expired_at: expiredAt,
      },
      select: {
        user_id: true,
        username: true,
        created_at: true,
        last_login: true,
        user_type_id: true,
        active: true,
        expired_at: true,
      },
    });

    return Response.json(
      { ...user, role },
      { status: 201 }
    );
  } catch (error) {
    console.error("BO USER CREATE ERROR:", error);
    return Response.json(
      { error: "Não foi possível criar o utilizador BO." },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const users = await prisma.users.findMany({
      orderBy: { username: "asc" },
      select: {
        user_id: true,
        username: true,
        created_at: true,
        last_login: true,
        user_type_id: true,
        active: true,
        expired_at: true,
      },
    });

    const roleIds = [
      ...new Set(
        users
          .map((user) => user.user_type_id)
          .filter((id) => id !== null)
      ),
    ];

    const [roles, roleAssignments] = await Promise.all([
      prisma.usersBOType.findMany({
        where: {
          userBOTypeID: { in: roleIds },
        },
        select: {
          userBOTypeID: true,
          userName: true,
        },
      }),

      prisma.rolePermissions.findMany({
        where: {
          role_id: { in: roleIds },
        },
        select: {
          role_id: true,
          permission_id: true,
          can_insert: true,
          can_edit: true,
          can_delete: true,
          Permissions: {
            select: {
              permission_key: true,
              name: true,
              module: true,
            },
          },
        },
      }),
    ]);

    const rolesById = new Map(
      roles.map((role) => [role.userBOTypeID, role])
    );

    const rolePermissionsById = new Map();

    for (const assignment of roleAssignments) {
      const permissions =
        rolePermissionsById.get(assignment.role_id) ?? [];

      permissions.push({
        permission_id: assignment.permission_id,
        permission_key: assignment.Permissions.permission_key,
        name: assignment.Permissions.name,
        module: assignment.Permissions.module,
        can_insert: assignment.can_insert,
        can_edit: assignment.can_edit,
        can_delete: assignment.can_delete,
      });

      rolePermissionsById.set(
        assignment.role_id,
        permissions
      );
    }

    return Response.json(
      users.map((user) => {
        const permissions =
          rolePermissionsById.get(user.user_type_id) ?? [];

        return {
          ...user,
          role: rolesById.get(user.user_type_id) ?? null,
          rolePermissionIds: permissions.map(
            (permission) => permission.permission_id
          ),
          permissions,
        };
      })
    );
  } catch (error) {
    console.error("BO USER LIST ERROR:", error);

    return Response.json(
      { error: "Não foi possível carregar os utilizadores BO." },
      { status: 500 }
    );
  }
}
