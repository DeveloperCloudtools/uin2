import test from "node:test";
import assert from "node:assert/strict";
import {
  buildKioskTag,
  canActivateKiosk,
  createAttemptLimiter,
  generateApiKey,
  hashApiKey,
  isActionFeature,
  isKioskOnline,
  isKioskWithinQuota,
  normalizeTagPrefix,
  serializeKiosk,
  validateFeatures,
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
  assert.deepEqual(result.data.features, [
    { feature_key: "checkin", image_url: null },
    { feature_key: "checkout", image_url: null },
  ]);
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

test("validateFeatures aceita imagem só nas funcionalidades-ação", () => {
  const url = "https://cdn.example.com/checkin.jpg";
  assert.deepEqual(
    validateFeatures([{ feature_key: "checkin", image_url: url }, "key_card"]).data,
    [
      { feature_key: "checkin", image_url: url },
      { feature_key: "key_card", image_url: null },
    ]
  );
  assert.ok(validateFeatures([{ feature_key: "key_card", image_url: url }]).error);
  assert.ok(validateFeatures([{ feature_key: "checkin", image_url: "ftp://x/y.jpg" }]).error);
  assert.deepEqual(validateFeatures([{ feature_key: "checkout", image_url: "" }]).data, [
    { feature_key: "checkout", image_url: null },
  ]);
});

test("validateKiosk valida a cor e a opacidade do escurecimento", () => {
  const ok = validateKiosk({ ...baseKiosk, overlay_color: "#1A2B3C", overlay_opacity: 40 });
  assert.equal(ok.data.kiosk.overlay_color, "#1a2b3c");
  assert.equal(ok.data.kiosk.overlay_opacity, 40);
  assert.equal(validateKiosk({ ...baseKiosk, overlay_opacity: "0" }).data.kiosk.overlay_opacity, 0);

  const omitted = validateKiosk(baseKiosk).data.kiosk;
  assert.equal("overlay_color" in omitted, false);
  assert.equal("overlay_opacity" in omitted, false);

  assert.ok(validateKiosk({ ...baseKiosk, overlay_color: "red" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, overlay_color: "#abc" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, overlay_opacity: 101 }).error);
  assert.ok(validateKiosk({ ...baseKiosk, overlay_opacity: -1 }).error);
  assert.ok(validateKiosk({ ...baseKiosk, overlay_opacity: 50.5 }).error);
  assert.ok(validateKiosk({ ...baseKiosk, overlay_opacity: "" }).error);
});

test("serializeKiosk devolve o escurecimento, com predefinição", () => {
  assert.equal(serializeKiosk({ kiosk_id: 1 }).overlay_color, "#000000");
  assert.equal(serializeKiosk({ kiosk_id: 1 }).overlay_opacity, 75);
  const result = serializeKiosk({ kiosk_id: 1, overlay_color: "#112233", overlay_opacity: 0 });
  assert.equal(result.overlay_color, "#112233");
  assert.equal(result.overlay_opacity, 0);
});

test("validateKiosk valida as cores dos títulos e do texto", () => {
  const ok = validateKiosk({ ...baseKiosk, title_color: "#FFAA00", text_color: "#ffffff" });
  assert.equal(ok.data.kiosk.title_color, "#ffaa00");
  assert.equal(ok.data.kiosk.text_color, "#ffffff");

  const automatic = validateKiosk({ ...baseKiosk, title_color: "", text_color: null });
  assert.equal(automatic.data.kiosk.title_color, null);
  assert.equal(automatic.data.kiosk.text_color, null);

  const omitted = validateKiosk(baseKiosk).data.kiosk;
  assert.equal("title_color" in omitted, false);
  assert.equal("text_color" in omitted, false);

  assert.ok(validateKiosk({ ...baseKiosk, title_color: "blue" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, text_color: "#fff" }).error);
  assert.ok(validateKiosk({ ...baseKiosk, text_color: 123 }).error);
});

test("serializeKiosk devolve as cores do texto (null = automático)", () => {
  const empty = serializeKiosk({ kiosk_id: 1 });
  assert.equal(empty.title_color, null);
  assert.equal(empty.text_color, null);
  const result = serializeKiosk({ kiosk_id: 1, title_color: "#112233", text_color: "#445566" });
  assert.equal(result.title_color, "#112233");
  assert.equal(result.text_color, "#445566");
});

test("isActionFeature segue o catálogo", () => {
  assert.equal(isActionFeature("checkin"), true);
  assert.equal(isActionFeature("checkout"), true);
  assert.equal(isActionFeature("key_card"), false);
  assert.equal(isActionFeature("spa"), false);
});

test("serializeKiosk devolve as imagens das funcionalidades-ação", () => {
  const url = "https://cdn.example.com/checkin.jpg";
  const result = serializeKiosk({
    kiosk_id: 1,
    KioskFeatures: [
      { feature_key: "checkin", image_url: url },
      { feature_key: "checkout", image_url: null },
      { feature_key: "key_card", image_url: url },
    ],
  });
  assert.deepEqual(result.features, ["checkin", "checkout", "key_card"]);
  assert.deepEqual(result.feature_images, { checkin: url });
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
