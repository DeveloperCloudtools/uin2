import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGuestOrderInfo,
  formatRoomSuffix,
  isGuestUser,
  pickGuestName,
  pickRoomNumber,
} from "./guestRoom.mjs";

const rows = [
  {
    guest_type: "acompanhante",
    room_number: "205",
    guest_name: "Ana",
    guest_surname: "Silva",
  },
  {
    guest_type: "titular",
    room_number: " 204 ",
    guest_name: "Simone",
    guest_surname: "Santos",
  },
];

test("isGuestUser aceita apenas user_type_id 1", () => {
  assert.equal(isGuestUser({ user_type_id: 1 }), true);
  assert.equal(isGuestUser({ user_type_id: "1" }), true);
  assert.equal(isGuestUser({ user_type_id: 2 }), false);
  assert.equal(isGuestUser({ user_type_id: null }), false);
  assert.equal(isGuestUser(null), false);
});

test("pickRoomNumber prefere o titular e limpa espaços", () => {
  assert.equal(pickRoomNumber(rows), "204");
});

test("pickRoomNumber usa o acompanhante se o titular não tiver quarto", () => {
  assert.equal(
    pickRoomNumber([
      { guest_type: "titular", room_number: "  " },
      { guest_type: "acompanhante", room_number: "12" },
    ]),
    "12"
  );
});

test("pickRoomNumber devolve null sem linhas ou sem quarto", () => {
  assert.equal(pickRoomNumber([]), null);
  assert.equal(pickRoomNumber(null), null);
  assert.equal(pickRoomNumber([{ guest_type: "titular", room_number: null }]), null);
});

test("pickRoomNumber corta a 50 caracteres", () => {
  const long = "x".repeat(80);
  assert.equal(pickRoomNumber([{ room_number: long }]).length, 50);
});

test("pickGuestName junta nome e apelido do titular", () => {
  assert.equal(pickGuestName(rows), "Simone Santos");
  assert.equal(pickGuestName([{ guest_name: "Rui", guest_surname: null }]), "Rui");
  assert.equal(pickGuestName([{ guest_name: " ", guest_surname: "" }]), null);
});

test("buildGuestOrderInfo só preenche para hóspedes", () => {
  assert.deepEqual(buildGuestOrderInfo({ user_type_id: 1 }, rows), {
    room_number: "204",
    guest_name: "Simone Santos",
  });
  assert.deepEqual(buildGuestOrderInfo({ user_type_id: 2 }, rows), {
    room_number: null,
    guest_name: null,
  });
  assert.deepEqual(buildGuestOrderInfo({ user_type_id: 1 }, []), {
    room_number: null,
    guest_name: null,
  });
});

test("formatRoomSuffix", () => {
  assert.equal(formatRoomSuffix("204"), " - Quarto 204");
  assert.equal(formatRoomSuffix(null), "");
});
