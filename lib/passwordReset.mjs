import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

export const PASSWORD_RESET_CODE_LENGTH = 6;
export const PASSWORD_RESET_CODE_TTL_MS = 10 * 60 * 1000;
export const PASSWORD_RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
export const PASSWORD_RESET_MAX_ATTEMPTS = 5;

export function generatePasswordResetCode() {
  return randomInt(0, 1_000_000)
    .toString()
    .padStart(PASSWORD_RESET_CODE_LENGTH, "0");
}

export function isPasswordResetCode(value) {
  return (
    typeof value === "string" &&
    new RegExp(`^\\d{${PASSWORD_RESET_CODE_LENGTH}}$`).test(value)
  );
}

export function hashPasswordResetCode(code, secret) {
  if (typeof secret !== "string" || !secret) {
    throw new Error("EMAIL_PASSWORD_ENCRYPTION_KEY não está configurada.");
  }

  return createHmac("sha256", secret)
    .update(`uin-fo-password-reset:v1:${code}`)
    .digest("hex");
}

export function passwordResetCodeMatches(code, storedHash, secret) {
  if (typeof storedHash !== "string" || !/^[a-f0-9]{64}$/i.test(storedHash)) {
    return false;
  }

  const providedHash = Buffer.from(
    hashPasswordResetCode(code, secret),
    "hex"
  );
  const expectedHash = Buffer.from(storedHash, "hex");
  return timingSafeEqual(providedHash, expectedHash);
}

export function isPasswordResetRequestCoolingDown(
  requestedAt,
  now = new Date()
) {
  if (!requestedAt) return false;

  const requestedAtTime = new Date(requestedAt).getTime();
  return (
    Number.isFinite(requestedAtTime) &&
    now.getTime() - requestedAtTime < PASSWORD_RESET_REQUEST_COOLDOWN_MS
  );
}

export function isPasswordResetAccountActive(user, now = new Date()) {
  const accountExpiresAt =
    new Date(user.created_at).getTime() + user.account_duration * 1000;
  return now.getTime() < accountExpiresAt;
}
