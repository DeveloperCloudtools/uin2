import { prisma } from "@/lib/prisma";
import { createAttemptLimiter, verifyApiKey } from "@/lib/kiosks.mjs";
import { kioskInclude, propertyHasKioskExtension } from "@/lib/kioskData";

// Tentativas falhadas de autenticação por IP (chave de API errada).
const authLimiter = createAttemptLimiter({ maxAttempts: 10, blockMs: 15 * 60 * 1000 });
const LAST_SEEN_THROTTLE_MS = 30 * 1000;

export function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  return forwardedFor ? forwardedFor.split(",")[0].trim() : "unknown";
}

function deny(message, status = 401, headers = {}) {
  return { response: Response.json({ error: message }, { status, headers }) };
}

// Autentica um pedido do UIN Kiosk: headers x-kiosk-tag + Authorization: Bearer <chave>.
// Devolve { kiosk } ou { response } com o erro a devolver.
// requiredFeatures: o kiosk tem de ter pelo menos uma destas funcionalidades.
export async function authenticateKiosk(request, { requiredFeatures = [] } = {}) {
  const ip = getClientIp(request);
  const limit = authLimiter.check(ip);
  if (limit.blocked) {
    return deny("Demasiadas tentativas falhadas. Tente mais tarde.", 429, {
      "Retry-After": String(limit.retryAfter),
    });
  }

  const tag = request.headers.get("x-kiosk-tag")?.trim();
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i);
  const apiKey = bearer?.[1]?.trim();
  if (!tag || !apiKey) {
    return deny("Credenciais do kiosk em falta.");
  }

  const kiosk = await prisma.kiosks.findUnique({
    where: { kiosk_tag: tag },
    include: kioskInclude,
  });
  if (!kiosk || !verifyApiKey(apiKey, kiosk.api_key_hash)) {
    authLimiter.fail(ip);
    return deny("Credenciais do kiosk inválidas.");
  }
  authLimiter.reset(ip);

  if (!kiosk.is_active) {
    return deny("O kiosk está inativo.", 403);
  }
  if (!(await propertyHasKioskExtension(kiosk.property_id))) {
    return deny("A propriedade não tem a extensão Kiosk ativa.", 403);
  }

  const features = kiosk.KioskFeatures.map((row) => row.feature_key);
  if (
    requiredFeatures.length &&
    !requiredFeatures.some((feature) => features.includes(feature))
  ) {
    return deny("Esta funcionalidade não está ativa neste kiosk.", 403);
  }

  const now = new Date();
  if (
    !kiosk.last_seen_at ||
    now.getTime() - new Date(kiosk.last_seen_at).getTime() > LAST_SEEN_THROTTLE_MS
  ) {
    await prisma.kiosks
      .update({ where: { kiosk_id: kiosk.kiosk_id }, data: { last_seen_at: now } })
      .catch((error) => console.error("KIOSK LAST SEEN ERROR:", error));
  }

  return { kiosk: { ...kiosk, features } };
}
