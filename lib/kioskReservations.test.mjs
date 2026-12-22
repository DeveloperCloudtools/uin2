import test from "node:test";
import assert from "node:assert/strict";
import {
  dateFromIso,
  lisbonToday,
  matchesReservationsToken,
  prepareReservationBatch,
  toKioskReservationRow,
  toProtelReservation,
} from "./kioskReservations.mjs";

const TODAY = "2026-02-10";

// Registo no formato enviado ao kiosk (dados de teste).
function sample(overrides = {}) {
  return {
    ReservationInfo: {
      ResNo: 5464,
      InternalResNo: "pl546410253p2",
      DateCI: "2026-02-13",
      DateCO: "2026-02-16",
      Booker: "Travelive SA",
      Company: "",
      Group: "GRP - WINE TRIP",
      Others: "",
      Room: 27,
      ResStatus: 0,
      Notes: "",
      hasCompanyVAT: 0,
      CompanyCountryID: -1,
      CompanyCountryName: "",
      RoomStatus: "Cleaned",
      RoomType: "EXR",
      Adults: 2,
      Childs: 1,
      BlockedVatNO: 1,
      BlockedCVatNO: 0,
      RateCode: "GRUPO",
      Price: 385,
      Total: 385.5,
      ...overrides.info,
    },
    GuestInfo: {
      GuestDetails: { ProfileID: 79, Salution: "", LastName: "Silva", FirstName: "Ana" },
      Address: { Country: "Grécia", Street: "Rua 1", PostalCode: "16673", City: "Voula ", Region: "" },
      PersonalID: {
        DateOfBirth: "1900-01-01T00:00:00",
        CountryOfBirth: "Portugal",
        Nationality: "Grécia",
        NrDoc: "",
        ExpDate: "2030-05-01T00:00:00",
        Issue: "",
      },
      Contacts: { Email: "ana@example.com", PhoneNumber: "", VatNo: "998180040" },
      ...overrides.guest,
    },
  };
}

test("matchesReservationsToken compara o valor exato", () => {
  assert.equal(matchesReservationsToken("abc123", "abc123"), true);
  assert.equal(matchesReservationsToken(" abc123 ", "abc123"), true);
  assert.equal(matchesReservationsToken("Bearer abc123", "abc123"), false);
  assert.equal(matchesReservationsToken("abc", "abc123"), false);
  assert.equal(matchesReservationsToken(null, "abc123"), false);
  assert.equal(matchesReservationsToken("abc123", ""), false);
  assert.equal(matchesReservationsToken("abc123", undefined), false);
});

test("lisbonToday usa o fuso de Lisboa", () => {
  assert.equal(lisbonToday(new Date("2026-07-01T23:30:00Z")), "2026-07-02");
  assert.equal(lisbonToday(new Date("2026-01-01T23:30:00Z")), "2026-01-01");
});

test("toKioskReservationRow converte o registo para as colunas", () => {
  const { data, error } = toKioskReservationRow(sample(), TODAY);
  assert.equal(error, undefined);
  assert.equal(data.res_no, 5464);
  assert.equal(data.internal_res_no, "PL546410253P2");
  assert.deepEqual(data.date_ci, dateFromIso("2026-02-13"));
  assert.equal(data.room, "27");
  assert.equal(data.booker, "Travelive SA");
  assert.equal(data.company, null);
  assert.equal(data.company_country_id, -1);
  assert.equal(data.has_company_vat, false);
  assert.equal(data.blocked_vat_no, true);
  assert.equal(data.price, "385.00");
  assert.equal(data.total, "385.50");
  assert.equal(data.childs, 1);
  assert.equal(data.guest_profile_id, 79);
  assert.equal(data.guest_city, "Voula");
  assert.equal(data.guest_nr_doc, null);
  // 1900-01-01 = sem data.
  assert.equal(data.guest_date_of_birth, null);
  assert.deepEqual(data.guest_exp_date, dateFromIso("2030-05-01"));
});

test("toKioskReservationRow: ProfileID -1 e ExpDate 2050-12-31 ficam null", () => {
  const { data } = toKioskReservationRow(
    sample({
      guest: {
        GuestDetails: { ProfileID: -1 },
        PersonalID: { ExpDate: "2050-12-31T00:00:00" },
      },
    }),
    TODAY
  );
  assert.equal(data.guest_profile_id, null);
  assert.equal(data.guest_exp_date, null);
  assert.equal(data.guest_first_name, null);
});

test("toKioskReservationRow recusa registos inválidos ou já terminados", () => {
  const error = (overrides) => toKioskReservationRow(sample(overrides), TODAY).error;
  assert.equal(toKioskReservationRow(null, TODAY).error, "O registo não é um objeto.");
  assert.match(error({ info: { ResNo: "x" } }), /ResNo/);
  assert.match(error({ info: { ResNo: 0 } }), /ResNo/);
  assert.match(error({ info: { InternalResNo: "" } }), /InternalResNo/);
  assert.match(error({ info: { DateCI: "13/02/2026" } }), /DateCI/);
  assert.match(error({ info: { DateCO: "2026-02-30" } }), /DateCO/);
  assert.match(error({ info: { DateCI: "2026-02-20" } }), /anterior/);
  assert.equal(error({ info: { DateCI: "2026-02-01", DateCO: "2026-02-09" } }), "O check-out já passou.");
  assert.equal(error({ info: { DateCI: "2026-02-01", DateCO: TODAY } }), undefined);
  assert.match(error({ info: { Room: "x".repeat(31) } }), /Room tem mais de 30/);
  assert.match(error({ info: { Adults: -1 } }), /Adults/);
  assert.match(error({ info: { Price: "abc" } }), /Price/);
  assert.match(error({ info: { hasCompanyVAT: 2 } }), /hasCompanyVAT/);
});

test("prepareReservationBatch recusa ResNo e InternalResNo repetidos no pedido", () => {
  const records = [
    sample(),
    sample({ info: { ResNo: 1, InternalResNo: "PL1" } }),
    sample({ info: { InternalResNo: "OUTRO" } }),
    sample({ info: { ResNo: 2, InternalResNo: "PL546410253P2" } }),
    sample({ info: { ResNo: 3, DateCO: "2025-01-01", DateCI: "2025-01-01", InternalResNo: "PL3" } }),
  ];
  const { rows, rejected } = prepareReservationBatch(records, TODAY);
  assert.deepEqual(rows.map((item) => item.index), [0, 1]);
  assert.deepEqual(rejected, [
    { index: 2, resNo: 5464, error: "ResNo repetido no pedido." },
    { index: 3, resNo: 2, error: "InternalResNo repetido no pedido." },
    { index: 4, resNo: 3, error: "O check-out já passou." },
  ]);
});

test("toProtelReservation devolve o formato do Protel", () => {
  const { data } = toKioskReservationRow(sample(), TODAY);
  const protel = toProtelReservation({ ...data, price: { toString: () => "385.00" } });
  assert.equal(protel.ReservationInfo.ResNo, 5464);
  assert.equal(protel.ReservationInfo.InternalResNo, "PL546410253P2");
  assert.equal(protel.ReservationInfo.DateCI, "2026-02-13");
  assert.equal(protel.ReservationInfo.DateCO, "2026-02-16");
  assert.equal(protel.ReservationInfo.Room, "27");
  assert.equal(protel.ReservationInfo.Company, "");
  assert.equal(protel.ReservationInfo.BlockedVatNO, 1);
  assert.equal(protel.ReservationInfo.Price, 385);
  assert.equal(protel.ReservationInfo.Adults, 2);
  assert.equal(protel.GuestInfo.GuestDetails.ProfileID, 79);
  assert.equal(protel.GuestInfo.GuestDetails.FirstName, "Ana");
  assert.equal(protel.GuestInfo.PersonalID.DateOfBirth, "");
  assert.equal(protel.GuestInfo.PersonalID.ExpDate, "2030-05-01T00:00:00");
  assert.equal(protel.GuestInfo.Contacts.VatNo, "998180040");
});
