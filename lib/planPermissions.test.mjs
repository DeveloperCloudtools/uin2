import test from "node:test";
import assert from "node:assert/strict";
import { applyPlanPermissionLimits } from "./planPermissions.mjs";

test("removes role permissions missing from the plan", () => {
  const result = applyPlanPermissionLimits(
    [
      {
        permission_key: "reservations.view",
        can_insert: true,
        can_edit: true,
        can_delete: true,
      },
      {
        permission_key: "orders.view",
        can_insert: true,
        can_edit: false,
        can_delete: false,
      },
    ],
    [
      {
        permission_key: "orders.view",
        can_insert: true,
        can_edit: false,
        can_delete: false,
      },
    ]
  );

  assert.deepEqual(result, [
    {
      permission_key: "orders.view",
      can_insert: true,
      can_edit: false,
      can_delete: false,
    },
  ]);
});

test("limits role actions to actions allowed by the plan", () => {
  const result = applyPlanPermissionLimits(
    [
      {
        permission_key: "reservations.view",
        can_insert: true,
        can_edit: true,
        can_delete: true,
      },
    ],
    [
      {
        permission_key: "reservations.view",
        can_insert: false,
        can_edit: true,
        can_delete: false,
      },
    ]
  );

  assert.deepEqual(result, [
    {
      permission_key: "reservations.view",
      can_insert: false,
      can_edit: true,
      can_delete: false,
    },
  ]);
});
