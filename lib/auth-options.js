
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import {
  isAdminRoleName,
  isSuperAdminRoleName,
  isSuperAdminUsername,
} from "@/lib/backendAccess.mjs";
import { prisma } from "@/lib/prisma";
import { applyPlanPermissionLimits } from "@/lib/planPermissions.mjs";

// =====================================================
// OBTER A DATA ATUAL EM PORTUGAL
// =====================================================

function getTodayPortugal() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

// =====================================================
// CONVERTER DATA DE EXPIRAÇÃO
// =====================================================

function getExpirationDate(value) {
  if (value instanceof Date) {
    return [
      value.getUTCFullYear(),
      String(value.getUTCMonth() + 1).padStart(2, "0"),
      String(value.getUTCDate()).padStart(2, "0"),
    ].join("-");
  }

  return String(value).slice(0, 10);
}

// =====================================================
// VERIFICAR SE A CONTA EXPIROU
// =====================================================

async function isAccountExpired(user) {
  // NULL = conta sem validade
  if (user.expired_at == null) {
    return false;
  }

  const expirationDate = getExpirationDate(user.expired_at);
  const today = getTodayPortugal();

  console.log("VERIFICAÇÃO DA CONTA:", {
    user_id: user.user_id,
    expired_at: expirationDate,
    today,
    active: user.active,
    expired: expirationDate < today,
  });

  // A conta só expira quando a data é anterior a hoje
  if (expirationDate < today) {
    const updated = await prisma.users.update({
      where: {
        user_id: user.user_id,
      },
      data: {
        active: false,
      },
    });

    console.log(
      "CONTA EXPIRADA - ACTIVE ATUALIZADO:",
      updated.active
    );

    return true;
  }

  return false;
}

async function getAccountAccess(username, type, roleId) {
  const role =
    roleId == null
      ? null
      : await prisma.usersBOType.findUnique({
          where: { userBOTypeID: Number(roleId) },
          select: { userName: true },
        });
  const roleName = role?.userName;
  const normalizedType =
    typeof type === "string" ? type.trim().toLowerCase() : "";
  const normalizedRoleName =
    typeof roleName === "string" ? roleName.trim().toLowerCase() : "";

  return {
    isAdministrator:
      normalizedType === "administrator" ||
      normalizedRoleName === "administrator",
    isAdmin: isAdminRoleName(type) || isAdminRoleName(roleName),
    isSuperAdmin:
      isSuperAdminUsername(username) ||
      isSuperAdminRoleName(type) ||
      isSuperAdminRoleName(roleName),
  };
}

// =====================================================
// CONFIGURAÇÃO NEXTAUTH
// =====================================================

export const authOptions = {
  session: {
    strategy: "jwt",
  },

  pages: {
    signIn: "/backend/login",
  },

  providers: [
    CredentialsProvider({
      name: "Login",

      credentials: {
        username: {
          label: "Username",
          type: "text",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },

      // =====================================================
      // AUTENTICAÇÃO
      // =====================================================

      async authorize(credentials) {
        try {
          if (!credentials?.username || !credentials?.password) {
            return null;
          }

          const user = await prisma.users.findFirst({
            where: {
              username: credentials.username,
            },
          });

          if (!user) {
            console.log("LOGIN: utilizador não encontrado");
            return null;
          }

          // PRIMEIRO: verificar se a conta expirou
          // Esta verificação acontece antes de verificar active.
          if (await isAccountExpired(user)) {
            console.log("LOGIN BLOQUEADO: conta expirada");
            return null;
          }

          // SEGUNDO: verificar se a conta está ativa
          if (user.active !== true) {
            console.log("LOGIN BLOQUEADO: conta desativada");
            return null;
          }

          // TERCEIRO: verificar password
          const passwordMatch = await bcrypt.compare(
            credentials.password,
            user.password
          );

          if (!passwordMatch) {
            console.log("LOGIN: password incorreta");
            return null;
          }

          // QUARTO: atualizar último login
          await prisma.users.update({
            where: {
              user_id: user.user_id,
            },
            data: {
              last_login: new Date(),
            },
          });

          console.log("LOGIN EFETUADO:", user.username);

          return {
            id: user.user_id,
            name: user.username,
            type: user.type,
            roleId: user.user_type_id,
          };

        } catch (error) {
          console.error("ERRO NA AUTENTICAÇÃO:", error);
          return null;
        }
      },
    }),
  ],

  // =====================================================
  // JWT
  // =====================================================

callbacks: {
  async jwt({ token, user }) {
    if (user) {
      token.id = user.id;
      token.type = user.type;
      token.roleId = user.roleId;
      const access = await getAccountAccess(
        user.name,
        user.type,
        user.roleId
      );
      token.isAdministrator = access.isAdministrator;
      token.isAdmin = access.isAdmin;
      token.isSuperAdmin = access.isSuperAdmin;
      token.accountAccessChecked = true;
    }

    if (token.accountAccessChecked !== true) {
      const access = await getAccountAccess(
        token.name,
        token.type,
        token.roleId
      );
      token.isAdministrator = access.isAdministrator;
      token.isAdmin = access.isAdmin;
      token.isSuperAdmin = access.isSuperAdmin;
      token.accountAccessChecked = true;
    }

    if (token.roleId) {
      const rolePermissions = await prisma.rolePermissions.findMany({
        where: { role_id: Number(token.roleId) },
        include: {
          Permissions: {
            select: {
              permission_key: true,
            },
          },
        },
      });
      let grantedPermissions = rolePermissions
        .filter((rp) => rp.Permissions)
        .map((rp) => ({
          ...rp.Permissions,
          can_insert: rp.can_insert,
          can_edit: rp.can_edit,
          can_delete: rp.can_delete,
        }));

      if (token.isSuperAdmin !== true) {
        const property = await prisma.properties.findFirst({
          orderBy: { property_id: "asc" },
          select: { plan_id: true },
        });

        if (property?.plan_id != null) {
          const planPermissions = await prisma.planPermissions.findMany({
            where: { plan_id: property.plan_id },
            select: {
              can_insert: true,
              can_edit: true,
              can_delete: true,
              Permissions: {
                select: { permission_key: true },
              },
            },
          });

          grantedPermissions = applyPlanPermissionLimits(
            grantedPermissions,
            planPermissions.map((permission) => ({
              permission_key: permission.Permissions.permission_key,
              can_insert: permission.can_insert,
              can_edit: permission.can_edit,
              can_delete: permission.can_delete,
            }))
          );
        }
      }

      token.permissionGrants = grantedPermissions;
      token.permissionKeys = grantedPermissions.map(
        (permission) => permission.permission_key
      );
    } else {
      token.permissionGrants = [];
      token.permissionKeys = [];
    }

    return token;
  },

  async session({ session, token }) {
    session.user.id = token.id;
    session.user.type = token.type;
    session.user.roleId = token.roleId;
    session.user.permissionKeys = token.permissionKeys || [];
    session.user.permissionGrants = token.permissionGrants || [];
    session.user.isAdministrator = token.isAdministrator || false;
    session.user.isAdmin = token.isAdmin === true;
    session.user.isSuperAdmin = token.isSuperAdmin === true;

    return session;
  },
},
};
