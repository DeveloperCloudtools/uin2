import assert from "node:assert/strict";
import test from "node:test";

import {
  exceedsPlanExpirationDate,
  isExpirationDateExpired,
  parseExpirationDate,
} from "./userExpiration.mjs";

test("parses optional expiration dates and rejects invalid calendar dates", () => {
  assert.equal(parseExpirationDate(""), null);
  assert.equal(
    parseExpirationDate("2026-12-11").toISOString(),
    "2026-12-11T00:00:00.000Z"
  );
  assert.throws(() => parseExpirationDate("2026-02-30"), {
    name: "TypeError",
  });
});

test("treats today and earlier dates as expired", () => {
  const now = new Date("2026-12-10T12:00:00.000Z");
  assert.equal(
    isExpirationDateExpired(new Date("2026-12-10T00:00:00.000Z"), now),
    true
  );
  assert.equal(
    isExpirationDateExpired(new Date("2026-12-11T00:00:00.000Z"), now),
    false
  );
});

test("user expiration cannot exceed the property plan expiration", () => {
  const planExpirationDate = parseExpirationDate("2027-01-31");

  assert.equal(
    exceedsPlanExpirationDate(
      parseExpirationDate("2027-01-31"),
      planExpirationDate
    ),
    false
  );
  assert.equal(
    exceedsPlanExpirationDate(
      parseExpirationDate("2027-02-01"),
      planExpirationDate
    ),
    true
  );
  assert.equal(exceedsPlanExpirationDate(null, planExpirationDate), false);
  assert.equal(
    exceedsPlanExpirationDate(parseExpirationDate("2027-02-01"), null),
    false
  );
});
