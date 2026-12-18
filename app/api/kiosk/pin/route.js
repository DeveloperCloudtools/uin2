import bcrypt from "bcrypt";
import { authenticateKiosk } from "@/lib/kioskAuth";
import { createAttemptLimiter } from "@/lib/kiosks.mjs";

// 5 tentativas erradas bloqueiam o PIN desse kiosk durante 5 minutos.
const pinLimiter = createAttemptLimiter({ maxAttempts: 5, blockMs: 5 * 60 * 1000 });

// Valida o PIN para entrar ou sair do modo kiosk.
export async function POST(request) {
  const auth = await authenticateKiosk(request);
  if (auth.response) return auth.response;

  const key = auth.kiosk.kiosk_tag;
  const limit = pinLimiter.check(key);
  if (limit.blocked) {
    return Response.json(
      { valid: false, error: "PIN bloqueado temporariamente.", retry_after: limit.retryAfter },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const body = await request.json().catch(() => null);
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";
  const valid = /^\d{4,8}$/.test(pin) && (await bcrypt.compare(pin, auth.kiosk.pin_hash));

  if (!valid) {
    const { attemptsRemaining } = pinLimiter.fail(key);
    return Response.json(
      { valid: false, error: "PIN incorreto.", attempts_remaining: attemptsRemaining },
      { status: 401 }
    );
  }

  pinLimiter.reset(key);
  return Response.json({ valid: true });
}
