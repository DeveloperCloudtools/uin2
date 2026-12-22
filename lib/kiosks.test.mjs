import test from "node:test";
import assert from "node:assert/strict";
import {
  buildKioskTag,
  canActivateKiosk,
  createAttemptLimiter,
  generateApiKey,
  hashApiKey,
  isKioskOnline,
  isKioskWithinQuota,
  normalizeTagPrefix,
  serializeKiosk,
  validateKiosk,
  verifyApiKey,
} from "./kiosks.mjs";

const baseKiosk = {
  name: " Receção 1 ",
  ip_address: "192.168.1.20",
  pms_type: "mpe",
  lock_type: "salto",
  operating_system: "windows",
  operation_mode: "online",
  pin: "1234",
  peripherals: [{ peripheral_type: "printer", quantity: 2 }],
  features: ["checkin", "checkout", "checkin"],
};

test("validateKiosk aceita dados válidos e normaliza", () => {
  const result = validateKiosk(baseKiosk, { isCreate: true });
  assert.equal(result.error, undefined);
  assert.equal(result.data.kiosk.name, "Receção 1");
  assert.equal(result.data.kiosk.is_active, true);
  assert.equal(result.data.pin, "1234");
  assert.deepEqual(result.data.features, ["checkin", "checkout"]);
  assert.deepEqual(result.data.peripherals, [
    { peripheral_type: "printer", quantity: 2 },
  ]);
});

test("validateKiosk aplica valores por omissão", () => {
  const result = validateKiosk({ name: "K", pin: "0000" }, { isCreate: true });
  assert.deepEqual(result.data.kiosk, {
    name: "K",
    ip_address: null,
    pms_type: "none",
    lock_type: "none",
    operating_system: "windows",
    operation_mode: "localhost",
    is_active: true,
  });
});

test("validateKiosk exige PIN só na criação", () => {
  assert.ok(validateKiosk({ name: "K" }, { isCreate: true }).error);
  assert.equal(validateKiosk({ name: "K" }).data.pin, null);
  assert.ok(validateKiosk({ name: "K", pin: "12a4" }).error);
  assert.ok(validateKiosk({ name: "K", pin: "123" }).error);
});

test("validateKiosk rejeita valores fora dos catálogos", () => {
  assert.ok(validateKiosk({ ...baseKiosk, ip_address: "999.1.1.1" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, pms_type: "x" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, lock_type: "x" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, operating_system: "dos" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, operation_mode: "x" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, features: ["x"] }).error);
  assert.ok(
    validateKiosk({
      ...baseKiosk,
      peripherals: [{ peripheral_type: "printer", quantity: 0 }],
    }).error
  );
  assert.ok(
    validateKiosk({
      ...baseKiosk,
      peripherals: [
        { peripheral_type: "printer", quantity: 1 },
        { peripheral_type: "printer", quantity: 1 },
      ],
    }).error
  );
  assert.ok(validateKiosk({ ...baseKiosk, name: "" }).error);
  assert.ok(validateKiosk(null).error);
});

test("buildKioskTag usa o primeiro número livre", () => {
  assert.equal(normalizeTagPrefix(" Hotel São João "), "HOTEL-SAO-JOAO");
  assert.equal(buildKioskTag("hotelx", []), "HOTELX-K01");
  assert.equal(buildKioskTag("hotelx", ["HOTELX-K01", "HOTELX-K03"]), "HOTELX-K02");
  assert.equal(buildKioskTag("", []), "PROPERTY-K01");
});

test("canActivateKiosk respeita a quantidade", () => {
  assert.equal(canActivateKiosk(0, 2), true);
  assert.equal(canActivateKiosk(2, 2), false);
  assert.equal(canActivateKiosk(0, null), false);
});

test("isKioskWithinQuota deixa funcionar só os primeiros N kiosks ativos", () => {
  assert.equal(isKioskWithinQuota(3, [7, 3, 5], 2), true);
  assert.equal(isKioskWithinQuota(5, [7, 3, 5], 2), true);
  assert.equal(isKioskWithinQuota(7, [7, 3, 5], 2), false);
  assert.equal(isKioskWithinQuota(3, [3], 0), false);
  assert.equal(isKioskWithinQuota(3, [3], null), false);
  assert.equal(isKioskWithinQuota(9, [3, 5], 5), false);
});

test("isKioskOnline usa a janela de 2 minutos", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  assert.equal(isKioskOnline(new Date(now - 60_000), now), true);
  assert.equal(isKioskOnline(new Date(now - 180_000), now), false);
  assert.equal(isKioskOnline(null, now), false);
});

test("chave de API: gerar, guardar hash e verificar", () => {
  const key = generateApiKey();
  const hash = hashApiKey(key);
  assert.ok(key.length >= 40);
  assert.equal(verifyApiKey(key, hash), true);
  assert.equal(verifyApiKey(`${key}x`, hash), false);
  assert.equal(verifyApiKey("", hash), false);
  assert.equal(verifyApiKey(key, null), false);
});

test("validateKiosk valida a imagem do kiosk", () => {
  const url = "https://minio.exemplo.pt/hotel/kiosk.png";
  assert.equal(validateKiosk({ ...baseKiosk, image_url: url }).data.kiosk.image_url, url);
  assert.equal(validateKiosk({ ...baseKiosk, image_url: "" }).data.kiosk.image_url, null);
  assert.equal(validateKiosk({ ...baseKiosk, image_url: null }).data.kiosk.image_url, null);
  assert.equal("image_url" in validateKiosk(baseKiosk).data.kiosk, false);
  assert.ok(validateKiosk({ ...baseKiosk, image_url: "javascript:alert(1)" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, image_url: "não é url" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, image_url: `https://x.pt/${"a".repeat(2048)}` }).error);
  assert.equal(serializeKiosk({ kiosk_id: 1 }).image_url, null);
  assert.equal(serializeKiosk({ kiosk_id: 1, image_url: url }).image_url, url);
});

test("serializeKiosk não expõe hashes", () => {
  const result = serializeKiosk({
    kiosk_id: 1,
    pin_hash: "x",
    api_key_hash: "y",
    KioskFeatures: [{ feature_key: "checkin" }],
    KioskPeripherals: [{ peripheral_type: "printer", quantity: 1 }],
  });
  assert.equal(result.pin_hash, undefined);
  assert.equal(result.api_key_hash, undefined);
  assert.equal(result.has_pin, true);
  assert.deepEqual(result.features, ["checkin"]);
});

test("createAttemptLimiter bloqueia e desbloqueia", () => {
  let now = 0;
  const limiter = createAttemptLimiter({ maxAttempts: 2, blockMs: 1000, now: () => now });
  limiter.fail("a");
  assert.equal(limiter.check("a").blocked, false);
  limiter.fail("a");
  assert.equal(limiter.check("a").blocked, true);
  now = 1001;
  assert.equal(limiter.check("a").blocked, false);
  limiter.fail("a");
  limiter.reset("a");
  assert.equal(limiter.check("a").blocked, false);
});
