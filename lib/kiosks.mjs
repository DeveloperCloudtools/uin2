import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { KIOSK_FEATURES, isActionFeature } from "./kioskFeatureCatalog.mjs";

export { KIOSK_FEATURE_CATALOG, KIOSK_FEATURES, isActionFeature } from "./kioskFeatureCatalog.mjs";

// Código estável da extensão que ativa os kiosks numa propriedade.
export const KIOSK_EXTENSION_CODE = "kiosk";

// Catálogos fixos. As etiquetas estão em public/locales (backend.kiosks.options).
export const PMS_TYPES = ["none", "mpe"];
export const LOCK_TYPES = ["none", "salto", "assa_abloy", "dormakaba"];
export const PERIPHERAL_TYPES = [
  "card_dispenser",
  "card_encoder",
  "printer",
  "document_scanner",
  "payment_terminal",
  "camera",
];
export const OPERATING_SYSTEMS = ["windows", "linux", "android", "ios"];
export const OPERATION_MODES = ["localhost", "online"];

export const KIOSK_NAME_MAX_LENGTH = 100;
export const KIOSK_QUANTITY_MAX = 99;
export const PERIPHERAL_QUANTITY_MAX = 20;
export const KIOSK_ONLINE_WINDOW_MS = 2 * 60 * 1000;
export const KIOSK_IMAGE_URL_MAX_LENGTH = 2048;
// Camada por cima das imagens de fundo do UIN Kiosk (cor e opacidade em %).
export const KIOSK_OVERLAY_DEFAULT_COLOR = "#000000";
export const KIOSK_OVERLAY_DEFAULT_OPACITY = 75;
const OVERLAY_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

// Cor #rrggbb. undefined = não alterar (edição sem o campo).
function validateOverlayColor(value) {
  if (value === undefined) return { data: undefined };
  if (typeof value !== "string" || !OVERLAY_COLOR_PATTERN.test(value.trim())) {
    return { error: "A cor de escurecimento não é válida." };
  }
  return { data: value.trim().toLowerCase() };
}

// Cor opcional #rrggbb: vazio/null = automático (o kiosk decide).
// undefined = não alterar.
function validateOptionalColor(value, error) {
  if (value === undefined) return { data: undefined };
  if (value === null || value === "") return { data: null };
  if (typeof value !== "string" || !OVERLAY_COLOR_PATTERN.test(value.trim())) {
    return { error };
  }
  return { data: value.trim().toLowerCase() };
}

// Percentagem inteira de 0 a 100. undefined = não alterar.
function validateOverlayOpacity(value) {
  if (value === undefined) return { data: undefined };
  const opacity = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (!Number.isInteger(opacity) || opacity < 0 || opacity > 100) {
    return { error: "A opacidade do escurecimento deve ser um número inteiro entre 0 e 100." };
  }
  return { data: opacity };
}

// Imagem da página inicial do kiosk: URL http(s) ou vazio (sem imagem).
// undefined = não alterar (edição sem o campo).
function validateImageUrl(value) {
  if (value === undefined) return { data: undefined };
  if (value === null || value === "") return { data: null };
  if (typeof value !== "string" || value.trim().length > KIOSK_IMAGE_URL_MAX_LENGTH) {
    return { error: "O URL da imagem não é válido." };
  }
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    return { data: url.href };
  } catch {
    return { error: "O URL da imagem não é válido." };
  }
}

const PIN_PATTERN = /^\d{4,8}$/;

function pickFromCatalog(value, catalog, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  return catalog.includes(value) ? value : undefined;
}

// Valida os dados de um kiosk vindos do BO.
// Na criação o PIN é obrigatório; na edição só muda se vier preenchido.
export function validateKiosk(body, { isCreate = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Dados inválidos." };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > KIOSK_NAME_MAX_LENGTH) {
    return {
      error: `O nome do kiosk é obrigatório e deve ter até ${KIOSK_NAME_MAX_LENGTH} caracteres.`,
    };
  }

  const rawIp = typeof body.ip_address === "string" ? body.ip_address.trim() : "";
  if (rawIp && isIP(rawIp) === 0) {
    return { error: "O endereço IP não é válido." };
  }

  const pmsType = pickFromCatalog(body.pms_type, PMS_TYPES, "none");
  if (!pmsType) return { error: "O tipo de PMS não é válido." };

  const lockType = pickFromCatalog(body.lock_type, LOCK_TYPES, "none");
  if (!lockType) return { error: "O tipo de fechadura não é válido." };

  const operatingSystem = pickFromCatalog(
    body.operating_system,
    OPERATING_SYSTEMS,
    "windows"
  );
  if (!operatingSystem) return { error: "O sistema operativo não é válido." };

  const operationMode = pickFromCatalog(
    body.operation_mode,
    OPERATION_MODES,
    "localhost"
  );
  if (!operationMode) return { error: "O modo de funcionamento não é válido." };

  const isActive = body.is_active === undefined ? true : body.is_active;
  if (typeof isActive !== "boolean") {
    return { error: "Indique se o kiosk está ativo." };
  }

  const pin = typeof body.pin === "string" ? body.pin.trim() : "";
  if (pin && !PIN_PATTERN.test(pin)) {
    return { error: "O PIN deve ter entre 4 e 8 dígitos." };
  }
  if (isCreate && !pin) {
    return { error: "O PIN é obrigatório." };
  }

  const imageUrl = validateImageUrl(body.image_url);
  if (imageUrl.error) return imageUrl;

  const overlayColor = validateOverlayColor(body.overlay_color);
  if (overlayColor.error) return overlayColor;

  const overlayOpacity = validateOverlayOpacity(body.overlay_opacity);
  if (overlayOpacity.error) return overlayOpacity;

  const titleColor = validateOptionalColor(
    body.title_color,
    "A cor dos títulos não é válida."
  );
  if (titleColor.error) return titleColor;

  const textColor = validateOptionalColor(body.text_color, "A cor do texto não é válida.");
  if (textColor.error) return textColor;

  const peripherals = validatePeripherals(body.peripherals ?? []);
  if (peripherals.error) return peripherals;

  const features = validateFeatures(body.features ?? []);
  if (features.error) return features;

  return {
    data: {
      kiosk: {
        name,
        ip_address: rawIp || null,
        pms_type: pmsType,
        lock_type: lockType,
        operating_system: operatingSystem,
        operation_mode: operationMode,
        is_active: isActive,
        ...(imageUrl.data !== undefined ? { image_url: imageUrl.data } : {}),
        ...(overlayColor.data !== undefined ? { overlay_color: overlayColor.data } : {}),
        ...(overlayOpacity.data !== undefined
          ? { overlay_opacity: overlayOpacity.data }
          : {}),
        ...(titleColor.data !== undefined ? { title_color: titleColor.data } : {}),
        ...(textColor.data !== undefined ? { text_color: textColor.data } : {}),
      },
      pin: pin || null,
      peripherals: peripherals.data,
      features: features.data,
    },
  };
}

// [{ peripheral_type, quantity }] sem tipos repetidos.
export function validatePeripherals(value) {
  if (!Array.isArray(value)) {
    return { error: "A lista de periféricos é inválida." };
  }

  const byType = new Map();
  for (const item of value) {
    const type = item?.peripheral_type;
    const quantity = Number(item?.quantity);
    if (!PERIPHERAL_TYPES.includes(type)) {
      return { error: "Existe um periférico com tipo inválido." };
    }
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > PERIPHERAL_QUANTITY_MAX
    ) {
      return {
        error: `A quantidade de cada periférico deve estar entre 1 e ${PERIPHERAL_QUANTITY_MAX}.`,
      };
    }
    if (byType.has(type)) {
      return { error: "Existem periféricos repetidos." };
    }
    byType.set(type, quantity);
  }

  return {
    data: [...byType].map(([peripheral_type, quantity]) => ({
      peripheral_type,
      quantity,
    })),
  };
}

// Funcionalidades ativas, sem repetidos: [{ feature_key, image_url }].
// Cada item pode ser só a chave ("checkin") ou { feature_key, image_url }.
// Só as funcionalidades-ação (isAction no catálogo) podem ter imagem.
export function validateFeatures(value) {
  if (!Array.isArray(value)) {
    return { error: "A lista de funcionalidades é inválida." };
  }

  const byKey = new Map();
  for (const item of value) {
    const isObject = item !== null && typeof item === "object";
    const key = isObject ? item.feature_key : item;
    if (!KIOSK_FEATURES.includes(key)) {
      return { error: "Existe uma funcionalidade inválida." };
    }

    const imageUrl = validateImageUrl(isObject ? item.image_url : undefined);
    if (imageUrl.error) return imageUrl;
    if (imageUrl.data && !isActionFeature(key)) {
      return { error: "Esta funcionalidade não pode ter imagem." };
    }
    byKey.set(key, imageUrl.data ?? null);
  }

  return {
    data: [...byKey].map(([feature_key, image_url]) => ({
      feature_key,
      image_url,
    })),
  };
}

// Prefixo da tag: a tag da propriedade em maiúsculas, só [A-Z0-9-].
export function normalizeTagPrefix(propertyTag) {
  const prefix = String(propertyTag ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return prefix || "PROPERTY";
}

// Tag única do kiosk: <TAG-PROPRIEDADE>-K<nn>, com o primeiro número livre.
export function buildKioskTag(propertyTag, existingTags = []) {
  const prefix = normalizeTagPrefix(propertyTag);
  const used = new Set(existingTags.map((tag) => String(tag).toUpperCase()));
  for (let number = 1; ; number += 1) {
    const tag = `${prefix}-K${String(number).padStart(2, "0")}`;
    if (!used.has(tag)) return tag;
  }
}

// Só se pode ter mais um kiosk ativo se a quantidade da extensão o permitir.
export function canActivateKiosk(activeCount, quantity) {
  return (
    Number.isInteger(quantity) && quantity > 0 && activeCount < quantity
  );
}

// Se a quantidade baixar depois de haver kiosks ativos, só os primeiros N
// kiosks ativos (por kiosk_id) continuam a funcionar.
export function isKioskWithinQuota(kioskId, activeKioskIds, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) return false;
  return [...activeKioskIds]
    .sort((a, b) => a - b)
    .slice(0, quantity)
    .includes(kioskId);
}

export function isKioskOnline(lastSeenAt, now = Date.now()) {
  if (!lastSeenAt) return false;
  const time = new Date(lastSeenAt).getTime();
  return Number.isFinite(time) && now - time <= KIOSK_ONLINE_WINDOW_MS;
}

export function generateApiKey() {
  return randomBytes(32).toString("base64url");
}

export function hashApiKey(apiKey) {
  return createHash("sha256").update(String(apiKey)).digest("hex");
}

export function verifyApiKey(apiKey, storedHash) {
  if (typeof apiKey !== "string" || !apiKey || typeof storedHash !== "string") {
    return false;
  }
  const given = Buffer.from(hashApiKey(apiKey), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return given.length === stored.length && timingSafeEqual(given, stored);
}

// Dados do kiosk para o BO e para o próprio kiosk, sem hashes.
export function serializeKiosk(kiosk, now = Date.now()) {
  return {
    kiosk_id: kiosk.kiosk_id,
    property_id: kiosk.property_id,
    kiosk_tag: kiosk.kiosk_tag,
    name: kiosk.name,
    ip_address: kiosk.ip_address,
    pms_type: kiosk.pms_type,
    lock_type: kiosk.lock_type,
    operating_system: kiosk.operating_system,
    operation_mode: kiosk.operation_mode,
    image_url: kiosk.image_url ?? null,
    overlay_color: kiosk.overlay_color ?? KIOSK_OVERLAY_DEFAULT_COLOR,
    overlay_opacity: kiosk.overlay_opacity ?? KIOSK_OVERLAY_DEFAULT_OPACITY,
    // Cores do texto no UIN Kiosk; null = automático.
    title_color: kiosk.title_color ?? null,
    text_color: kiosk.text_color ?? null,
    is_active: kiosk.is_active,
    has_pin: Boolean(kiosk.pin_hash),
    last_seen_at: kiosk.last_seen_at,
    online: isKioskOnline(kiosk.last_seen_at, now),
    created_at: kiosk.created_at,
    updated_at: kiosk.updated_at,
    peripherals: (kiosk.KioskPeripherals ?? []).map((row) => ({
      peripheral_type: row.peripheral_type,
      quantity: row.quantity,
    })),
    features: (kiosk.KioskFeatures ?? []).map((row) => row.feature_key),
    // Imagem de cada funcionalidade-ação: { checkin: "https://…" }.
    feature_images: Object.fromEntries(
      (kiosk.KioskFeatures ?? [])
        .filter((row) => row.image_url && isActionFeature(row.feature_key))
        .map((row) => [row.feature_key, row.image_url])
    ),
  };
}

// Limitador de tentativas em memória (PIN e autenticação do kiosk).
export function createAttemptLimiter({
  maxAttempts = 5,
  blockMs = 5 * 60 * 1000,
  now = () => Date.now(),
} = {}) {
  const records = new Map();

  return {
    check(key) {
      const record = records.get(key);
      if (!record?.blockedUntil) return { blocked: false };
      const remaining = record.blockedUntil - now();
      if (remaining > 0) {
        return { blocked: true, retryAfter: Math.ceil(remaining / 1000) };
      }
      records.delete(key);
      return { blocked: false };
    },
    fail(key) {
      const record = records.get(key) ?? { count: 0, blockedUntil: null };
      record.count += 1;
      if (record.count >= maxAttempts) {
        record.blockedUntil = now() + blockMs;
      }
      records.set(key, record);
      return { attemptsRemaining: Math.max(0, maxAttempts - record.count) };
    },
    reset(key) {
      records.delete(key);
    },
  };
}
