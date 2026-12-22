
import assert from "node:assert/strict";
import test from "node:test";

import {
  canChangeUserExpiration,
  getRequiredPermissions,
  hasAnyPermission,
  isAdminRoleName,
  isSuperAdminRoleName,
  isSuperAdminUser,
  isSuperAdminUsername,
} from "./backendAccess.mjs";

test("protects only the configured backend pages", () => {
  assert.deepEqual(
    getRequiredPermissions("/backend/reservations"),
    [{ permissionKey: "reservations.view", action: "view" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/backend/orders"),
    [{ permissionKey: "orders.view", action: "view" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/backend/properties"),
    [{ permissionKey: "properties", action: "view" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/backend/service-reservations"),
    [{ permissionKey: "services.view", action: "view" }]
  );

  assert.equal(
    getRequiredPermissions("/backend/products"),
    null
  );

  assert.deepEqual(
    getRequiredPermissions("/backend/users-bo"),
    [{ permissionKey: "usersbo", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/backend/personalize"),
    [{ permissionKey: "personalization", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/backend/languages"),
    [{ permissionKey: "languages", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/backend/properties"),
    [{ permissionKey: "properties", action: "view" }]
  );
});

test("protects only the configured API modules", () => {
  assert.equal(getRequiredPermissions("/api/plans/current", "GET"), null);
  assert.equal(getRequiredPermissions("/api/languages", "GET"), null);
  assert.equal(getRequiredPermissions("/api/personalize", "GET"), null);
  assert.equal(getRequiredPermissions("/api/reservations", "POST"), null);

  assert.deepEqual(
    getRequiredPermissions("/api/reservations", "GET"),
    [{ permissionKey: "reservations.view", action: "view" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/orders", "GET"),
    [{ permissionKey: "orders.view", action: "view" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/orders/12", "PUT"),
    [{ permissionKey: "orders.view", action: "edit" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/orders/12", "DELETE"),
    [{ permissionKey: "orders.view", action: "delete" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/properties", "GET"),
    [
      { permissionKey: "properties", action: "view" },
      { permissionKey: "usersbo", action: "view" },
    ]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/plans", "GET"),
    [{ permissionKey: "properties", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/backend/extensions"),
    [{ permissionKey: "extensions", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/extensions/3", "PUT"),
    [{ permissionKey: "extensions", action: "edit" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/backend/kiosks"),
    [{ permissionKey: "kiosks", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/kiosks", "POST"),
    [{ permissionKey: "kiosks", action: "insert" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/kiosks/4/api-key", "POST"),
    [{ permissionKey: "kiosks", action: "edit" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/kiosks/4", "DELETE"),
    [{ permissionKey: "kiosks", action: "delete" }]
  );
  assert.equal(getRequiredPermissions("/api/kiosk/config", "GET"), null);
  assert.equal(getRequiredPermissions("/api/kiosk/reservation", "PUT"), null);
  // Autenticadas na própria rota (token do import e chave do kiosk).
  assert.equal(getRequiredPermissions("/api/kiosk/pp_xml_ckit_insertres", "POST"), null);
  assert.equal(getRequiredPermissions("/api/kiosk/pp_xml_ckit_findres", "GET"), null);
  assert.deepEqual(
    getRequiredPermissions("/api/properties/12/extensions", "GET"),
    [
      { permissionKey: "properties", action: "view" },
      { permissionKey: "usersbo", action: "view" },
    ]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/properties/12", "PUT"),
    [{ permissionKey: "properties", action: "edit" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/properties/12", "DELETE"),
    [{ permissionKey: "properties", action: "delete" }]
  );
  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [{
          permission_key: "property",
          can_insert: true,
          can_edit: true,
          can_delete: false,
        }],
      },
      [{ permissionKey: "properties", action: "edit" }]
    ),
    true
  );

  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [],
        permissionKeys: ["usersbo"],
      },
      [{ permissionKey: "usersbo", action: "view" }]
    ),
    true
  );

  assert.deepEqual(
    getRequiredPermissions("/api/personalize", "POST"),
    [{ permissionKey: "personalization", action: "edit" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/languages", "POST"),
    [{ permissionKey: "languages", action: "insert" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/languages/1", "DELETE"),
    [{ permissionKey: "languages", action: "delete" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/users/fo", "GET"),
    [{ permissionKey: "usersfo.view", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/users/bo", "GET"),
    [{ permissionKey: "usersbo", action: "view" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/permissions", "GET"),
    [
      { permissionKey: "permissions", action: "view" },
      { permissionKey: "roles", action: "view" },
      { permissionKey: "usersbo", action: "view" },
    ]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/roles", "GET"),
    [
      { permissionKey: "roles", action: "view" },
      { permissionKey: "usersbo", action: "view" },
    ]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/properties", "GET"),
    [
      { permissionKey: "properties", action: "view" },
      { permissionKey: "usersbo", action: "view" },
    ]
  );

  for (const [path, action] of [
    ["/api/emailSettings", "edit"],
    ["/api/emailTemplates", "insert"],
    ["/api/chatbotsStay", "edit"],
    ["/api/staychatCampaigns", "insert"],
    ["/api/staychatCampaigns/mass-update", "edit"],
    ["/api/staychatCampaigns/mass-cleanup", "delete"],
  ]) {
    assert.deepEqual(
      getRequiredPermissions(path, "POST"),
      [{ permissionKey: "settingspwd", action }]
    );
  }

  assert.deepEqual(
    getRequiredPermissions("/api/emailTemplates/12", "PUT"),
    [{ permissionKey: "settingspwd", action: "edit" }]
  );
  assert.deepEqual(
    getRequiredPermissions("/api/emailTemplates/12", "DELETE"),
    [{ permissionKey: "settingspwd", action: "delete" }]
  );
  assert.deepEqual(
    getRequiredPermissions(
      "/api/staychatCampaigns/items/12",
      "PATCH"
    ),
    [{ permissionKey: "settingspwd", action: "edit" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/services", "GET"),
    [{ permissionKey: "services.view", action: "view" }]
  );

  assert.equal(getRequiredPermissions("/api/service-reservations", "GET"), null);
  assert.equal(getRequiredPermissions("/api/service-reservations", "POST"), null);

  assert.deepEqual(
    getRequiredPermissions("/api/service-reservations/manage", "GET"),
    [{ permissionKey: "services.view", action: "view" }]
  );

  assert.deepEqual(
    getRequiredPermissions("/api/service-reservations/manage/12", "PATCH"),
    [{ permissionKey: "services.view", action: "edit" }]
  );

  assert.equal(
    getRequiredPermissions("/api/products", "POST"),
    null
  );

  assert.equal(
    getRequiredPermissions("/api/areas/12", "PUT"),
    null
  );
});

test("checks action flags on page permissions and supports legacy tokens", () => {
  assert.equal(
    hasAnyPermission(
      { isAdministrator: true },
      [{ permissionKey: "reservations.view", action: "delete" }]
    ),
    false
  );

  assert.equal(
    hasAnyPermission(
      {
        isAdministrator: true,
        permissionGrants: [{
          permission_key: "reservations.view",
          can_insert: false,
          can_edit: false,
          can_delete: true,
        }],
      },
      [{ permissionKey: "reservations.view", action: "delete" }]
    ),
    true
  );

  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [{
          permission_key: "reservations.view",
          can_insert: true,
          can_edit: false,
          can_delete: true,
        }],
      },
      [{ permissionKey: "reservations.view", action: "insert" }]
    ),
    true
  );

  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [{
          permission_key: "orders.view",
          can_insert: true,
          can_edit: false,
          can_delete: false,
        }],
      },
      [{ permissionKey: "orders.view", action: "edit" }]
    ),
    false
  );

  assert.equal(
    hasAnyPermission(
      { permissionKeys: ["orders.edit"] },
      [{ permissionKey: "orders.view", action: "edit" }]
    ),
    true
  );

  assert.equal(
    hasAnyPermission(
      { permissionKeys: ["orders.view"] },
      [{ permissionKey: "orders.view", action: "edit" }]
    ),
    false
  );

  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [{
          permission_key: "orders",
          can_insert: false,
          can_edit: true,
          can_delete: false,
        }],
      },
      [{ permissionKey: "orders.view", action: "view" }]
    ),
    true
  );

  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [{
          permission_key: "table.reservations",
          can_insert: false,
          can_edit: true,
          can_delete: false,
        }],
      },
      [{ permissionKey: "reservations.view", action: "edit" }]
    ),
    true
  );

  assert.equal(
    hasAnyPermission(
      {
        permissionGrants: [{
          permission_key: "services.reservations",
          can_insert: true,
          can_edit: false,
          can_delete: false,
        }],
      },
      [{ permissionKey: "services.view", action: "insert" }]
    ),
    true
  );
});

test("SuperAdmin username is recognized case-insensitively", () => {
  assert.equal(isSuperAdminUsername("SuperAdmin"), true);
  assert.equal(isSuperAdminUsername(" superadmin "), true);
  assert.equal(isSuperAdminUsername("Administrator"), false);
  assert.equal(isSuperAdminRoleName(" SuperAdmin "), true);
  assert.equal(isAdminRoleName("Admin"), true);
  assert.equal(isAdminRoleName("Administrator"), true);
  assert.equal(isAdminRoleName("Manager"), false);
});

test("SuperAdmin has access to every permission", () => {
  assert.equal(
    hasAnyPermission(
      { isSuperAdmin: true },
      [{ permissionKey: "reservations.view", action: "delete" }]
    ),
    true
  );
});

test("expiration changes are limited by actor and target type", () => {
  const normalUser = { user_id: 2, username: "user", role: { userName: "Staff" } };
  const superAdminUser = {
    user_id: 3,
    username: "staff",
    role: { userName: "SuperAdmin" },
  };

  assert.equal(
    canChangeUserExpiration({ id: 1, isAdmin: true }, normalUser),
    true
  );
  assert.equal(
    canChangeUserExpiration({ id: 1, isAdmin: true }, superAdminUser),
    false
  );
  assert.equal(
    canChangeUserExpiration({ id: 1, isAdmin: false }, normalUser),
    false
  );
  assert.equal(
    canChangeUserExpiration(
      { id: 1, isAdmin: true },
      { user_id: 1, username: "admin", role: { userName: "Administrator" } }
    ),
    false
  );
  assert.equal(
    canChangeUserExpiration({ id: 3, isSuperAdmin: true }, superAdminUser),
    true
  );
  assert.equal(
    isSuperAdminUser({ username: "staff", role: { userName: "SuperAdmin" } }),
    true
  );
});
