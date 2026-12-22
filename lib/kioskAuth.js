import { prisma } from "@/lib/prisma";
import {
  createAttemptLimiter,
  isKioskWithinQuota,
  verifyApiKey,
} from "@/lib/kiosks.mjs";
import { getPropertyKioskAccess, kioskInclude } from "@/lib/kioskData";

// Tentativas falhadas de autenticação por IP (chave de API errada).
const authLimiter = createAttemptLimiter({ maxAttempts: 10, blockMs: 15 * 60 * 1000 });
const LAST_SEEN_THROTTLE_MS = 30 * 1000;

export function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  return forwardedFor ? forwardedFor.split(",")[0].trim() : "unknown";
}

// code permite ao UIN Kiosk saber porque foi recusado (ecrã de bloqueio).
function deny(message, { status = 401, code, headers = {} } = {}) {
  return {
    response: Response.json({ error: message, code }, { status, headers }),
  };
}

// Autentica um pedido do UIN Kiosk: headers x-kiosk-tag + Authorization: Bearer <chave>.
// Devolve { kiosk } ou { response } com o erro a devolver.
// requiredFeatures: o kiosk tem de ter pelo menos uma destas funcionalidades.
export async function authenticateKiosk(request, { requiredFeatures = [] } = {}) {
  const ip = getClientIp(request);
  const limit = authLimiter.check(ip);
  if (limit.blocked) {
    return deny("Demasiadas tentativas falhadas. Tente mais tarde.", {
      status: 429,
      code: "KIOSK_AUTH_BLOCKED",
      headers: { "Retry-After": String(limit.retryAfter) },
    });
  }

  const tag = request.headers.get("x-kiosk-tag")?.trim();
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i);
  const apiKey = bearer?.[1]?.trim();
  if (!tag || !apiKey) {
    return deny("Credenciais do kiosk em falta.", { code: "KIOSK_INVALID_CREDENTIALS" });
  }

  const kiosk = await prisma.kiosks.findUnique({
    where: { kiosk_tag: tag },
    include: kioskInclude,
  });
  if (!kiosk || !verifyApiKey(apiKey, kiosk.api_key_hash)) {
    authLimiter.fail(ip);
    return deny("Credenciais do kiosk inválidas.", { code: "KIOSK_INVALID_CREDENTIALS" });
  }
  authLimiter.reset(ip);

  if (!kiosk.is_active) {
    return deny("O kiosk está inativo.", { status: 403, code: "KIOSK_INACTIVE" });
  }
  const access = await getPropertyKioskAccess(kiosk.property_id);
  if (!access.hasExtension) {
    return deny("A propriedade não tem a extensão Kiosk ativa.", {
      status: 403,
      code: "KIOSK_EXTENSION_INACTIVE",
    });
  }
  if (!isKioskWithinQuota(kiosk.kiosk_id, access.activeKioskIds, access.quantity)) {
    return deny(
      `A propriedade só permite ${access.quantity} kiosk(s) ativo(s). Este kiosk está fora do limite.`,
      { status: 403, code: "KIOSK_LIMIT_EXCEEDED" }
    );
  }

  const features = kiosk.KioskFeatures.map((row) => row.feature_key);
  if (
    requiredFeatures.length &&
    !requiredFeatures.some((feature) => features.includes(feature))
  ) {
    return deny("Esta funcionalidade não está ativa neste kiosk.", {
      status: 403,
      code: "KIOSK_FEATURE_DISABLED",
    });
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
