import test from "node:test";
import assert from "node:assert/strict";
import { validateExtension, validateExtensionIds } from "./extensions.mjs";

test("validateExtension aceita nome e estado", () => {
  assert.deepEqual(validateExtension({ name: "  Spa  ", is_active: false }), {
    data: { name: "Spa", is_active: false },
  });
});

test("validateExtension assume ativo quando omitido", () => {
  assert.deepEqual(validateExtension({ name: "Spa" }).data, {
    name: "Spa",
    is_active: true,
  });
});

test("validateExtension rejeita nome vazio ou demasiado longo", () => {
  assert.ok(validateExtension({ name: "   " }).error);
  assert.ok(validateExtension({ name: "a".repeat(101) }).error);
  assert.ok(validateExtension(null).error);
});

test("validateExtension rejeita estado não booleano", () => {
  assert.ok(validateExtension({ name: "Spa", is_active: "sim" }).error);
});

test("validateExtensionIds remove duplicados", () => {
  assert.deepEqual(validateExtensionIds([1, 2, 2]), { data: [1, 2] });
  assert.deepEqual(validateExtensionIds([]), { data: [] });
});

test("validateExtensionIds rejeita valores inválidos", () => {
  assert.ok(validateExtensionIds("1").error);
  assert.ok(validateExtensionIds([0]).error);
  assert.ok(validateExtensionIds(["1"]).error);
  assert.ok(validateExtensionIds([1.5]).error);
});
