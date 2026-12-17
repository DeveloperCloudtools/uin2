import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCheckReservationsUrl,
  buildUpdates,
  collectReservationNumbers,
  mapGuestToUpdate,
  mapReservationToUpdate,
  toReservationNumber,
} from "./guestsCheckinsSync.mjs";

// Exemplo de resposta real da API do hotel
const sampleResponse = [
  {
    ReservationInfo: [
      {
        ReservationNumber: "5881",
        DateCI: "2025-12-22",
        DateCO: "2025-12-23",
        Room: "11",
        Adults: 2,
        Childs: 0,
        resStatus: "Confirmado",
      },
    ],
    GuestInfo: [
      {
        GuestDetails: [
          { ProfileID: 3279, Salution: "Mrs.", LastName: "Santos", FirstName: "Simone" },
        ],
        Address: [{ Country: "Portugal", City: "Paredes" }],
        PersonalID: [
          { DateOfBirth: "2001-01-11T00:00:00", Nationality: "Portugal" },
        ],
        Contacts: [{ Email: "guest@example.com", PhoneNumber: "980" }],
      },
    ],
  },
];

const reservationData = {
  room_number: "11",
  checkin_date: new Date("2025-12-22T00:00:00Z"),
  checkout_date: new Date("2025-12-23T00:00:00Z"),
  reservation_adults: 2,
  reservation_childs: 0,
  reservation_status: "Confirmado",
};

const guestData = {
  guest_name: "Simone",
  guest_surname: "Santos",
  birth_date: new Date("2001-01-11T00:00:00Z"),
  nationality: "Portugal",
  country: "Portugal",
  email: "guest@example.com",
  phone_number: "980",
};

test("toReservationNumber aceita texto e números e rejeita vazios", () => {
  assert.equal(toReservationNumber(" 2un82y "), "2un82y");
  assert.equal(toReservationNumber(5881), "5881");
  assert.equal(toReservationNumber(""), null);
  assert.equal(toReservationNumber("   "), null);
  assert.equal(toReservationNumber(null), null);
  assert.equal(toReservationNumber(NaN), null);
  assert.equal(toReservationNumber("x".repeat(101)), null);
});

test("collectReservationNumbers devolve números únicos e ignora inválidos", () => {
  assert.deepEqual(
    collectReservationNumbers([
      { reservation_number: "3279" },
      { reservation_number: "3279" },
      { reservation_number: "2un82y" },
      { reservation_number: "" },
      { reservation_number: null },
      {},
    ]),
    ["3279", "2un82y"]
  );
  assert.deepEqual(collectReservationNumbers(null), []);
});

test("buildCheckReservationsUrl usa o caminho fixo", () => {
  assert.equal(
    buildCheckReservationsUrl("192.168.145.22:5200"),
    "http://192.168.145.22:5200/uin/checkreservations"
  );
  assert.equal(
    buildCheckReservationsUrl(" http://192.168.145.22:5200/ "),
    "http://192.168.145.22:5200/uin/checkreservations"
  );
  assert.throws(() => buildCheckReservationsUrl(undefined), /não está configurado/);
  assert.throws(() => buildCheckReservationsUrl("host/outro"), /inválido/);
});

test("mapReservationToUpdate converte os campos da reserva", () => {
  assert.deepEqual(
    mapReservationToUpdate(sampleResponse[0].ReservationInfo[0]),
    reservationData
  );
  assert.deepEqual(mapReservationToUpdate({ DateCI: "não é data", Room: "" }), {
    room_number: null,
  });
});

test("mapGuestToUpdate converte os campos do hóspede", () => {
  assert.deepEqual(mapGuestToUpdate(sampleResponse[0].GuestInfo[0]), {
    guest_id: 3279,
    data: guestData,
  });
  assert.deepEqual(mapGuestToUpdate({ GuestDetails: [{ ProfileID: 1, FirstName: "Ana" }] }), {
    guest_id: 1,
    data: { guest_name: "Ana" },
  });
  assert.equal(mapGuestToUpdate({ GuestDetails: [{}] }), null);
});

test("buildUpdates atualiza os registos da reserva e o hóspede pelo guest_id", () => {
  const rows = [
    { id: 1, reservation_number: "5881", guest_id: 3279 },
    { id: 2, reservation_number: "5881", guest_id: 4000 },
    { id: 3, reservation_number: "5881", guest_id: null },
    { id: 4, reservation_number: "2un82y", guest_id: 3279 },
  ];

  const { updates, notFoundNumbers } = buildUpdates(rows, sampleResponse);

  assert.deepEqual(updates, [
    { id: 1, data: { ...reservationData, ...guestData } },
    { id: 2, data: reservationData },
    { id: 3, data: reservationData },
  ]);
  assert.deepEqual(notFoundNumbers, ["2un82y"]);
});

test("buildUpdates ignora reservas que não foram pedidas", () => {
  const { updates, notFoundNumbers } = buildUpdates(
    [{ id: 1, reservation_number: "9999", guest_id: 3279 }],
    sampleResponse
  );

  assert.deepEqual(updates, []);
  assert.deepEqual(notFoundNumbers, ["9999"]);
});

test("buildUpdates aceita um objeto único e respostas inválidas", () => {
  const rows = [{ id: 1, reservation_number: "5881", guest_id: 3279 }];

  assert.equal(buildUpdates(rows, sampleResponse[0]).updates.length, 1);
  assert.deepEqual(buildUpdates(rows, null), {
    updates: [],
    notFoundNumbers: ["5881"],
  });
  assert.deepEqual(buildUpdates(rows, [{ GuestInfo: "x" }]).updates, []);
});
