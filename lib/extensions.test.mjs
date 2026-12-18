import test from "node:test";
import assert from "node:assert/strict";
import {
  extensionRequiresQuantity,
  validateExtension,
  validateExtensionIds,
  validatePropertyExtensions,
} from "./extensions.mjs";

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

test("validatePropertyExtensions aceita ids e objetos com quantidade", () => {
  assert.deepEqual(validatePropertyExtensions([1, { extension_id: 2, quantity: 3 }]), {
    data: [
      { extension_id: 1, quantity: null },
      { extension_id: 2, quantity: 3 },
    ],
  });
  assert.deepEqual(
    validatePropertyExtensions([{ extension_id: 2, quantity: "4" }]).data,
    [{ extension_id: 2, quantity: 4 }]
  );
});

test("validatePropertyExtensions rejeita quantidades inválidas", () => {
  assert.ok(validatePropertyExtensions([{ extension_id: 1, quantity: 0 }]).error);
  assert.ok(validatePropertyExtensions([{ extension_id: 1, quantity: 100 }]).error);
  assert.ok(validatePropertyExtensions([{ extension_id: 1, quantity: 1.5 }]).error);
  assert.ok(validatePropertyExtensions([{ extension_id: "1" }]).error);
  assert.ok(validatePropertyExtensions(null).error);
});

test("extensionRequiresQuantity apenas para kiosk", () => {
  assert.equal(extensionRequiresQuantity({ code: "kiosk" }), true);
  assert.equal(extensionRequiresQuantity({ code: null }), false);
});
