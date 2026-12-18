
const protectedBackendPages = [
  ["/backend/reservations", "reservations.view"],
  ["/backend/orders", "orders.view"],
  ["/backend/service-reservations", "services.view"],
  ["/backend/permissions", "permissions"],
  ["/backend/roles", "roles"],
  ["/backend/properties", "properties"],
  ["/backend/plans", "plans"],
  ["/backend/extensions", "extensions"],
  ["/backend/kiosks", "kiosks"],
  ["/backend/users-bo", "usersbo"],
  ["/backend/users-fo", "usersfo.view"],
  ["/backend/advancedConfigurations", "settingspwd"],
  ["/backend/personalize", "personalization"],
  ["/backend/languages", "languages"],
];

const permissionKeyAliases = {
  reservations: ["table.reservations"],
  services: ["services.reservations"],
  properties: ["property"],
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

function getRequiredAction(pathname, method) {
  const action = getAction(method);

  if (
    method === "POST" &&
    isPathWithin(pathname, "/api/staychatCampaigns/mass-cleanup")
  ) {
    return "delete";
  }

  // Gerar uma nova chave de API de um kiosk é uma edição do kiosk.
  if (method === "POST" && /^\/api\/kiosks\/[^/]+\/api-key$/.test(pathname)) {
    return "edit";
  }

  if (
    method === "POST" &&
    [
      "/api/personalize",
      "/api/emailSettings",
      "/api/chatbotsStay",
      "/api/staychatCampaigns/mass-update",
    ].some((path) => isPathWithin(pathname, path))
  ) {
    return "edit";
  }

  return action;
}

function getPermissionRequirement(permissionKey, action) {
  return [{ permissionKey, action }];
}

function getPermissionRequirements(requirements) {
  return requirements.map(([permissionKey, action]) => ({
    permissionKey,
    action,
  }));
}

export function getRequiredPermissions(pathname, method = "GET") {
  const normalizedMethod = method.toUpperCase();

  if (pathname === "/api/plans/current") return null;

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

  if (
    (normalizedMethod === "GET" &&
      ["/api/languages", "/api/personalize"].includes(pathname)) ||
    (normalizedMethod === "POST" && pathname === "/api/reservations")
  ) {
    return null;
  }

  const action = getRequiredAction(pathname, normalizedMethod);

  // API dos dispositivos kiosk: autenticada na route handler com a chave do kiosk.
  if (isPathWithin(pathname, "/api/kiosk")) return null;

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
    if (normalizedMethod === "GET") {
      return getPermissionRequirements([
        ["permissions", "view"],
        ["roles", "view"],
        ["usersbo", "view"],
      ]);
    }
    return getPermissionRequirement("permissions", action);
  }

  // Gestão de roles
  if (isPathWithin(pathname, "/api/roles")) {
    if (normalizedMethod === "GET") {
      return getPermissionRequirements([
        ["roles", "view"],
        ["usersbo", "view"],
      ]);
    }
    return getPermissionRequirement("roles", action);
  }

  // Propriedades
  if (isPathWithin(pathname, "/api/properties")) {
    if (normalizedMethod === "GET") {
      return getPermissionRequirements([
        ["properties", "view"],
        ["usersbo", "view"],
      ]);
    }
    return getPermissionRequirement("properties", action);
  }

  // Planos disponíveis para propriedades no backoffice
  if (isPathWithin(pathname, "/api/plans")) {
    return getPermissionRequirement("properties", action);
  }

  // Extensões: apenas SuperAdmin (nenhum utilizador tem esta permissão)
  if (isPathWithin(pathname, "/api/extensions")) {
    return getPermissionRequirement("extensions", action);
  }

  // Kiosks da propriedade (backoffice)
  if (isPathWithin(pathname, "/api/kiosks")) {
    return getPermissionRequirement("kiosks", action);
  }

  // Personalização
  if (isPathWithin(pathname, "/api/personalize")) {
    return getPermissionRequirement("personalization", action);
  }

  // Linguagens
  if (isPathWithin(pathname, "/api/languages")) {
    return getPermissionRequirement("languages", action);
  }

  // Configurações de email e Staychat
  if (
    isPathWithin(pathname, "/api/emailSettings") ||
    isPathWithin(pathname, "/api/emailTemplates") ||
    isPathWithin(pathname, "/api/chatbotsStay") ||
    isPathWithin(pathname, "/api/staychatCampaigns")
  ) {
    return getPermissionRequirement("settingspwd", action);
  }

  // Gestão de utilizadores FO (antes da regra abrangente de /api/users)
  if (isPathWithin(pathname, "/api/users/fo")) {
    return getPermissionRequirement("usersfo.view", action);
  }

  // Gestão de utilizadores BO
  if (isPathWithin(pathname, "/api/users")) {
    return getPermissionRequirement("usersbo", action);
  }

  // Gestão de utilizadores FO
  if (isPathWithin(pathname, "/api/users-fo")) {
    return getPermissionRequirement("usersfo.view", action);
  }

  return null;
}

export function hasAnyPermission(token, requiredPermissions) {
  // Sem permissões específicas exigidas
  if (!requiredPermissions) return true;

  // Apenas o SuperAdmin tem acesso total.
  if (token?.isSuperAdmin) return true;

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
      const hasGrant = token.permissionGrants.some(
        (grant) =>
          acceptedKeys.has(grant.permission_key) &&
          (!actionField || grant[actionField] === true)
      );
      if (hasGrant) return true;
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
