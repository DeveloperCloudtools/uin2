import test from "node:test";
import assert from "node:assert/strict";
import {
  groupReservation,
  parseDate,
  parseInteger,
  surnameMatches,
  validateReservationLookup,
  validateReservationUpdate,
} from "./kioskReservation.mjs";

test("parseDate aceita data simples, com e sem fuso", () => {
  assert.equal(parseDate("2000-01-02").toISOString(), "2000-01-02T00:00:00.000Z");
  assert.equal(parseDate("2026-12-18T10:00:00").toISOString(), "2026-12-18T10:00:00.000Z");
  assert.equal(parseDate("2026-12-18T10:00:00+01:00").toISOString(), "2026-12-18T09:00:00.000Z");
  assert.equal(parseDate(""), null);
  assert.throws(() => parseDate("ontem"));
  assert.throws(() => parseDate(5));
});

test("parseInteger valida limites", () => {
  assert.equal(parseInteger("3"), 3);
  assert.equal(parseInteger(null), null);
  assert.throws(() => parseInteger(-1));
  assert.throws(() => parseInteger(1.5));
});

test("validateReservationLookup exige número e apelido", () => {
  assert.deepEqual(validateReservationLookup({ reservation_number: " 12 ", surname: "Silva" }), {
    data: { reservationNumber: "12", surname: "Silva" },
  });
  assert.ok(validateReservationLookup({ reservation_number: "12" }).error);
  assert.ok(validateReservationLookup({ surname: "Silva" }).error);
});

test("surnameMatches ignora acentos, maiúsculas e aceita um dos apelidos", () => {
  const rows = [{ guest_surname: "Conceição Silva" }, { guest_surname: null }];
  assert.equal(surnameMatches(rows, "conceicao silva"), true);
  assert.equal(surnameMatches(rows, "SILVA"), true);
  assert.equal(surnameMatches(rows, "Sil"), false);
});

test("groupReservation coloca o titular primeiro", () => {
  const result = groupReservation([
    { id: 2, reservation_number: "R1", guest_type: "acompanhante", guest_name: "B" },
    { id: 3, reservation_number: "R1", guest_type: "titular", guest_name: "A", room_number: "101" },
  ]);
  assert.equal(result.room_number, "101");
  assert.deepEqual(result.guests.map((guest) => guest.id), [3, 2]);
  assert.equal(groupReservation([]), null);
});

test("validateReservationUpdate só inclui campos enviados", () => {
  const result = validateReservationUpdate({
    reservation_number: "R1",
    guests: [{ id: 1, guest_name: " Ana ", email: "", birth_date: "1990-05-01", ignored: "x" }],
  });
  assert.deepEqual(result.data.guests[0].data, {
    guest_name: "Ana",
    email: null,
    birth_date: new Date("1990-05-01T00:00:00Z"),
  });
});

test("validateReservationUpdate rejeita dados inválidos", () => {
  assert.ok(validateReservationUpdate({ guests: [{ id: 1 }] }).error);
  assert.ok(validateReservationUpdate({ reservation_number: "R1", guests: [] }).error);
  assert.ok(validateReservationUpdate({ reservation_number: "R1", guests: [{ id: 0 }] }).error);
  assert.ok(validateReservationUpdate({ reservation_number: "R1", guests: [{ id: 1 }, { id: 1 }] }).error);
  assert.ok(validateReservationUpdate({ reservation_number: "R1", guests: [{ id: 1, email: "x" }] }).error);
  assert.ok(validateReservationUpdate({ reservation_number: "R1", guests: [{ id: 1, birth_date: "x" }] }).error);
  assert.ok(validateReservationUpdate({ reservation_number: "R1", guests: [{ id: 1, gender: "a".repeat(11) }] }).error);
});
