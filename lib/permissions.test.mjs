import assert from "node:assert/strict";
import test from "node:test";

import { validatePermission } from "./permissions.js";

test("validates page permissions", () => {
  const validation = validatePermission({
    permission_key: "reservations.view",
    name: "Ver reservas",
    module: "reservations",
  });

  assert.deepEqual(validation, {
    data: {
      permission_key: "reservations.view",
      name: "Ver reservas",
      module: "reservations",
      description: null,
    },
  });
});

