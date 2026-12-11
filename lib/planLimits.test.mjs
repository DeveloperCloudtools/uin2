import test from "node:test";
import assert from "node:assert/strict";
import {
  hasReachedActiveLimit,
  validatePlanActiveLimit,
} from "./planLimits.mjs";

test("unlimited plans never reach an active limit", () => {
  assert.equal(hasReachedActiveLimit(100, null), false);
});

test("a plan reaches its active limit at the configured number", () => {
  assert.equal(hasReachedActiveLimit(3, 3), true);
  assert.equal(hasReachedActiveLimit(2, 3), false);
});

test("returns the plan-limit modal message when the active count is full", async () => {
  const prisma = {
    properties: {
      findFirst: async () => ({ plan_id: 1 }),
    },
    planConditions: {
      findUnique: async () => ({ area_limit: 4 }),
    },
    Areas: {
      count: async () => 4,
    },
  };

  const message = await validatePlanActiveLimit({
    prisma,
    limitField: "area_limit",
    modelName: "Areas",
    idField: "area_id",
    currentVisible: false,
    requestedVisible: true,
    isSuperAdmin: false,
    label: "área",
  });

  assert.equal(
    message,
    "Atingiu o limite máximo de áreas para o plano atual."
  );
});
