import assert from "node:assert/strict";
import test from "node:test";
import {
  filterSelectedReservationShiftIndexes,
  normalizeSelectedReservationShiftIndexes,
} from "./reservationShifts.js";

const schedule = {
  days: {
    segunda: [
      { start: "09:00", end: "12:00" },
      { start: "13:00", end: "18:00" },
    ],
    terca: [{ start: "10:00", end: "16:00" }],
  },
};

test("normalizes selected shift indexes and keeps legacy schedules unrestricted", () => {
  assert.deepEqual(
    normalizeSelectedReservationShiftIndexes(schedule, [1]),
    [1]
  );
  assert.deepEqual(
    normalizeSelectedReservationShiftIndexes(schedule, null),
    [0, 1]
  );
  assert.deepEqual(normalizeSelectedReservationShiftIndexes(schedule, []), []);
});

test("rejects shift indexes that do not exist in the schedule", () => {
  assert.equal(
    normalizeSelectedReservationShiftIndexes(schedule, [2]),
    null
  );
  assert.equal(
    normalizeSelectedReservationShiftIndexes(schedule, ["1"]),
    null
  );
});

test("drops stale selections when the schedule loses shifts", () => {
  assert.deepEqual(filterSelectedReservationShiftIndexes(schedule, [0, 3]), [0]);
});

