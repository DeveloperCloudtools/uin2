
const protectedBackendPages = [
  ["/backend/reservations", "reservations.view"],
  ["/backend/orders", "orders.view"],
  ["/backend/service-reservations", "services.view"],
  ["/backend/permissions", "permissions"],
  ["/backend/roles", "roles"],
  ["/backend/properties", "properties"],
  ["/backend/users-bo", "usersbo"],
  ["/backend/users-fo", "usersfo.view"],
  ["/backend/advancedConfigurations", "settingspwd"],
];

const permissionKeyAliases = {
  reservations: ["table.reservations"],
  services: ["services.reservations"],
};

export function isSuperAdminUsername(username) {
  return (
    typeof username === "string" &&
    username.trim().toLowerCase() === "superadmin"
  );
}

export function isSuperAdminRoleName(roleName) {
  return (
    typeof roleName === "string" &&
    roleName.trim().toLowerCase() === "superadmin"
  );
}

export function isAdminRoleName(roleName) {
  return (
    typeof roleName === "string" &&
    ["admin", "administrator"].includes(roleName.trim().toLowerCase())
  );
}

export function isSuperAdminUser(user) {
  return (
    isSuperAdminUsername(user?.username) ||
    isSuperAdminRoleName(user?.role?.userName) ||
    isSuperAdminRoleName(user?.roleName)
  );
}

export function canChangeUserExpiration(actor, target) {
  if (actor?.isSuperAdmin === true) return true;
  if (actor?.isAdmin !== true) return false;
  if (Number(actor.id) === Number(target?.user_id)) return false;
  return !isSuperAdminUser(target);
}

function isPathWithin(pathname, basePath) {
  return (
    pathname === basePath ||
    pathname.startsWith(`${basePath}/`)
  );
}

function getAction(method) {
  switch (method.toUpperCase()) {
    case "POST":
      return "insert";
    case "PUT":
    case "PATCH":
      return "edit";
    case "DELETE":
      return "delete";
    default:
      return "view";
  }
}

function getPermissionRequirement(permissionKey, action) {
  return [{ permissionKey, action }];
}

export function getRequiredPermissions(pathname, method = "GET") {
  const normalizedMethod = method.toUpperCase();

  // Páginas protegidas do backend
  if (pathname.startsWith("/backend/")) {
    const entry = protectedBackendPages.find(([path]) =>
      isPathWithin(pathname, path)
    );

    return entry
      ? getPermissionRequirement(entry[1], "view")
      : null;
  }

  // APIs
  if (!pathname.startsWith("/api/")) return null;

  // Reservas FO validam a sua própria sessão na route handler.
  if (pathname === "/api/service-reservations") return null;

  // Reservas
  if (isPathWithin(pathname, "/api/reservations")) {
    return getPermissionRequirement("reservations.view", getAction(normalizedMethod));
  }

  // Pedidos
  if (isPathWithin(pathname, "/api/orders")) {
    return getPermissionRequirement("orders.view", getAction(normalizedMethod));
  }

  // Serviços e reservas de serviços
  if (
    isPathWithin(pathname, "/api/services") ||
    isPathWithin(pathname, "/api/service-reservations")
  ) {
    return getPermissionRequirement("services.view", getAction(normalizedMethod));
  }

  // Gestão de permissões
  if (isPathWithin(pathname, "/api/permissions")) {
    return getPermissionRequirement("permissions", getAction(normalizedMethod));
  }

  // Gestão de roles
  if (isPathWithin(pathname, "/api/roles")) {
    return getPermissionRequirement("roles", getAction(normalizedMethod));
  }

  // Propriedades
  if (isPathWithin(pathname, "/api/properties")) {
    return getPermissionRequirement("properties", getAction(normalizedMethod));
  }

  // Gestão de utilizadores BO
  if (isPathWithin(pathname, "/api/users")) {
    return getPermissionRequirement("usersbo", getAction(normalizedMethod));
  }

  // Gestão de utilizadores FO
  if (isPathWithin(pathname, "/api/users-fo")) {
    return getPermissionRequirement("usersfo.view", getAction(normalizedMethod));
  }

  // Configurações
  if (isPathWithin(pathname, "/api/settings")) {
    return getPermissionRequirement("settingspwd", getAction(normalizedMethod));
  }

  return null;
}

export function hasAnyPermission(token, requiredPermissions) {
  // Sem permissões específicas exigidas
  if (!requiredPermissions) return true;

  // Administrator e SuperAdmin têm acesso total
  if (token?.isAdministrator || token?.isSuperAdmin) return true;

  return requiredPermissions.some(({ permissionKey, action }) => {
    const actionField = {
      insert: "can_insert",
      edit: "can_edit",
      delete: "can_delete",
    }[action];

    const baseKey = permissionKey.endsWith(".view")
      ? permissionKey.slice(0, -".view".length)
      : permissionKey;
    const acceptedKeys = new Set([
      permissionKey,
      baseKey,
      `${baseKey}.view`,
      ...(permissionKeyAliases[baseKey] || []).flatMap((alias) => [
        alias,
        `${alias}.view`,
      ]),
    ]);

    if (Array.isArray(token?.permissionGrants)) {
      return token.permissionGrants.some(
        (grant) =>
          acceptedKeys.has(grant.permission_key) &&
          (!actionField || grant[actionField] === true)
      );
    }

    const legacyKeys = Array.isArray(token?.permissionKeys)
      ? token.permissionKeys
      : [];
    if (action === "view") {
      return [...acceptedKeys].some((key) => legacyKeys.includes(key));
    }

    const legacySuffixes = {
      insert: ["insert", "create", "add"],
      edit: ["edit", "update"],
      delete: ["delete", "remove"],
    }[action] || [];
    const baseKeys = [...acceptedKeys].map((key) =>
      key.endsWith(".view") ? key.slice(0, -".view".length) : key
    );
    return baseKeys.some((key) =>
      legacySuffixes.some((suffix) => legacyKeys.includes(`${key}.${suffix}`))
    );
  });
}
