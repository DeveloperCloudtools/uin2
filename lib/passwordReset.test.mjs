import assert from "node:assert/strict";
import test from "node:test";

import {
  generatePasswordResetCode,
  hashPasswordResetCode,
  isPasswordResetAccountActive,
  isPasswordResetCode,
  isPasswordResetRequestCoolingDown,
  passwordResetCodeMatches,
} from "./passwordReset.mjs";

test("generates six-digit reset codes, including leading zeroes", () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    assert.equal(isPasswordResetCode(generatePasswordResetCode()), true);
  }

  assert.equal(isPasswordResetCode("000042"), true);
  assert.equal(isPasswordResetCode("12345"), false);
  assert.equal(isPasswordResetCode("1234567"), false);
});

test("reset-code hashes require the matching secret and code", () => {
  const secret = "test-password-reset-secret";
  const hash = hashPasswordResetCode("001234", secret);

  assert.equal(passwordResetCodeMatches("001234", hash, secret), true);
  assert.equal(passwordResetCodeMatches("001235", hash, secret), false);
  assert.equal(
    passwordResetCodeMatches("001234", hash, "different-secret"),
    false
  );
});

test("reset requests are throttled for one minute", () => {
  const now = new Date("2026-12-10T12:01:00.000Z");

  assert.equal(
    isPasswordResetRequestCoolingDown(
      new Date("2026-12-10T12:00:30.000Z"),
      now
    ),
    true
  );
  assert.equal(
    isPasswordResetRequestCoolingDown(
      new Date("2026-12-10T12:00:00.000Z"),
      now
    ),
    false
  );
  assert.equal(isPasswordResetRequestCoolingDown(null, now), false);
});

test("expired FO accounts cannot reset their password", () => {
  const user = {
    created_at: new Date("2026-12-10T12:00:00.000Z"),
    account_duration: 3600,
  };
  const now = new Date("2026-12-10T13:00:00.000Z");

  assert.equal(isPasswordResetAccountActive(user, now), false);
  assert.equal(
    isPasswordResetAccountActive(user, new Date("2026-12-10T12:59:59.000Z")),
    true
  );
});
