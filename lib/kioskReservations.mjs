import { createHash, timingSafeEqual } from "node:crypto";

// Reservas recebidas pelo UIN Kiosk (formato pp_xml_ckit_findres do Protel)
// e guardadas na tabela kioskReservations.

export const KIOSK_RESERVATIONS_BATCH_MAX = 500;
const LISBON_TIME_ZONE = "Europe/Lisbon";
// Datas que o Protel usa como "sem data".
const PLACEHOLDER_DATES = new Set(["1900-01-01", "2050-12-31"]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_MAX = 99_999_999.99;

// Compara o header Authorization com o token (KIOSK_RESERVATIONS_TOKEN) em tempo constante.
export function matchesReservationsToken(header, expected) {
  if (typeof header !== "string" || typeof expected !== "string" || !expected) return false;
  const digest = (value) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header.trim()), digest(expected));
}

// Data de hoje (AAAA-MM-DD) em Lisboa.
export function lisbonToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: LISBON_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// AAAA-MM-DD -> Date (meia-noite UTC), como o Prisma guarda @db.Date.
export function dateFromIso(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function isoFromDate(value) {
  return value instanceof Date && !Number.isNaN(value.getTime())
    ? value.toISOString().slice(0, 10)
    : "";
}

function parseIsoDate(value) {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, 10);
  if (!ISO_DATE.test(text)) return null;
  const date = dateFromIso(text);
  return isoFromDate(date) === text ? text : null;
}

// Texto opcional: "" e -1 = null. Números são aceites (ex.: Room 8002).
function optionalText(value, max, field) {
  if (value === undefined || value === null) return { data: null };
  if (typeof value !== "string" && typeof value !== "number") {
    return { error: `${field} não é válido.` };
  }
  const text = String(value).trim();
  if (!text || text === "-1") return { data: null };
  if (text.length > max) return { error: `${field} tem mais de ${max} caracteres.` };
  return { data: text };
}

function integer(value, { min, max, fallback }, field) {
  if (value === undefined || value === null || value === "") return { data: fallback };
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    return { error: `${field} não é válido.` };
  }
  return { data: number };
}

function flag(value, field) {
  if (value === undefined || value === null || value === "") return { data: false };
  if (value === true || value === 1 || value === "1") return { data: true };
  if (value === false || value === 0 || value === "0") return { data: false };
  return { error: `${field} não é válido.` };
}

function decimal(value, field) {
  if (value === undefined || value === null || value === "") return { data: "0.00" };
  const number = Number(value);
  if (!Number.isFinite(number) || Math.abs(number) > DECIMAL_MAX) {
    return { error: `${field} não é válido.` };
  }
  return { data: number.toFixed(2) };
}

// Data opcional do hóspede: vazia, inválida ou de "sem data" (1900-01-01, 2050-12-31) = null.
function optionalGuestDate(value) {
  const iso = parseIsoDate(value);
  return iso && !PLACEHOLDER_DATES.has(iso) ? dateFromIso(iso) : null;
}

// Converte um registo do array para as colunas de kioskReservations.
// Devolve { data } ou { error } (mensagem em pt-PT para o resumo do import).
export function toKioskReservationRow(record, today = lisbonToday()) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { error: "O registo não é um objeto." };
  }
  const info = record.ReservationInfo ?? {};
  const guestInfo = record.GuestInfo ?? {};
  const details = guestInfo.GuestDetails ?? {};
  const address = guestInfo.Address ?? {};
  const personal = guestInfo.PersonalID ?? {};
  const contacts = guestInfo.Contacts ?? {};

  const resNo = Number(info.ResNo);
  if (!Number.isInteger(resNo) || resNo <= 0 || resNo > 4_294_967_295) {
    return { error: "ResNo em falta ou inválido." };
  }

  const internalResNo =
    typeof info.InternalResNo === "string" ? info.InternalResNo.trim().toUpperCase() : "";
  if (!internalResNo || internalResNo.length > 50) {
    return { error: "InternalResNo em falta ou inválido." };
  }

  const dateCi = parseIsoDate(info.DateCI);
  const dateCo = parseIsoDate(info.DateCO);
  if (!dateCi || !dateCo) return { error: "DateCI ou DateCO em falta ou inválida." };
  if (dateCo < dateCi) return { error: "DateCO é anterior a DateCI." };
  if (dateCo < today) return { error: "O check-out já passou." };

  const room = optionalText(info.Room, 30, "Room");
  if (room.error) return room;

  // [coluna, resultado]; o primeiro erro recusa o registo.
  const fields = [
    ["booker", optionalText(info.Booker, 255, "Booker")],
    ["company", optionalText(info.Company, 255, "Company")],
    ["group_name", optionalText(info.Group, 255, "Group")],
    ["others", optionalText(info.Others, 65_535, "Others")],
    ["res_status", integer(info.ResStatus, { min: -128, max: 127, fallback: 0 }, "ResStatus")],
    ["notes", optionalText(info.Notes, 65_535, "Notes")],
    ["has_company_vat", flag(info.hasCompanyVAT, "hasCompanyVAT")],
    [
      "company_country_id",
      integer(
        info.CompanyCountryID,
        { min: -2_147_483_648, max: 2_147_483_647, fallback: -1 },
        "CompanyCountryID"
      ),
    ],
    ["company_country_name", optionalText(info.CompanyCountryName, 100, "CompanyCountryName")],
    [
      "company_street_address",
      optionalText(info.CompanyStreetAddress, 255, "CompanyStreetAddress"),
    ],
    ["company_zip_code", optionalText(info.CompanyZipCode, 30, "CompanyZipCode")],
    ["company_city", optionalText(info.CompanyCity, 100, "CompanyCity")],
    ["company_state", optionalText(info.CompanyState, 100, "CompanyState")],
    ["company_vat_no", optionalText(info.CompanyVatNo, 50, "CompanyVatNo")],
    ["company_email", optionalText(info.CompanyEmail, 255, "CompanyEmail")],
    ["room_status", optionalText(info.RoomStatus, 30, "RoomStatus")],
    ["room_type", optionalText(info.RoomType, 30, "RoomType")],
    ["adults", integer(info.Adults, { min: 0, max: 65_535, fallback: 0 }, "Adults")],
    ["childs", integer(info.Childs, { min: 0, max: 65_535, fallback: 0 }, "Childs")],
    ["blocked_vat_no", flag(info.BlockedVatNO, "BlockedVatNO")],
    ["blocked_c_vat_no", flag(info.BlockedCVatNO, "BlockedCVatNO")],
    ["rate_code", optionalText(info.RateCode, 50, "RateCode")],
    ["price", decimal(info.Price, "Price")],
    ["total", decimal(info.Total, "Total")],
    [
      "guest_profile_id",
      integer(details.ProfileID, { min: -1, max: 4_294_967_295, fallback: null }, "ProfileID"),
    ],
    ["guest_salutation", optionalText(details.Salution, 20, "Salution")],
    ["guest_last_name", optionalText(details.LastName, 150, "LastName")],
    ["guest_first_name", optionalText(details.FirstName, 100, "FirstName")],
    ["guest_country", optionalText(address.Country, 100, "Country")],
    ["guest_street", optionalText(address.Street, 255, "Street")],
    ["guest_postal_code", optionalText(address.PostalCode, 30, "PostalCode")],
    ["guest_city", optionalText(address.City, 100, "City")],
    ["guest_region", optionalText(address.Region, 100, "Region")],
    ["guest_country_of_birth", optionalText(personal.CountryOfBirth, 100, "CountryOfBirth")],
    ["guest_nationality", optionalText(personal.Nationality, 100, "Nationality")],
    ["guest_nr_doc", optionalText(personal.NrDoc, 50, "NrDoc")],
    ["guest_issue", optionalText(personal.Issue, 100, "Issue")],
    ["guest_email", optionalText(contacts.Email, 255, "Email")],
    ["guest_phone_number", optionalText(contacts.PhoneNumber, 50, "PhoneNumber")],
    ["guest_vat_no", optionalText(contacts.VatNo, 50, "VatNo")],
  ];

  const row = {
    res_no: resNo,
    internal_res_no: internalResNo,
    date_ci: dateFromIso(dateCi),
    date_co: dateFromIso(dateCo),
    room: room.data ?? "",
  };
  for (const [column, result] of fields) {
    if (result.error) return { error: result.error };
    row[column] = result.data;
  }
  // ProfileID -1 ou 0 = sem perfil.
  if (!(row.guest_profile_id > 0)) row.guest_profile_id = null;
  row.guest_date_of_birth = optionalGuestDate(personal.DateOfBirth);
  row.guest_exp_date = optionalGuestDate(personal.ExpDate);

  return { data: row };
}

// Valida um bloco de registos: recusa os inválidos e os ResNo / InternalResNo
// repetidos dentro do bloco. Devolve { rows: [{ index, row }], rejected: [...] }.
export function prepareReservationBatch(records, today = lisbonToday()) {
  const rows = [];
  const rejected = [];
  const resNos = new Set();
  const internalResNos = new Set();

  records.forEach((record, index) => {
    const result = toKioskReservationRow(record, today);
    const resNo = record?.ReservationInfo?.ResNo ?? null;
    if (result.error) {
      rejected.push({ index, resNo, error: result.error });
      return;
    }
    const row = result.data;
    if (resNos.has(row.res_no)) {
      rejected.push({ index, resNo, error: "ResNo repetido no pedido." });
      return;
    }
    if (internalResNos.has(row.internal_res_no)) {
      rejected.push({ index, resNo, error: "InternalResNo repetido no pedido." });
      return;
    }
    resNos.add(row.res_no);
    internalResNos.add(row.internal_res_no);
    rows.push({ index, row });
  });

  return { rows, rejected };
}

const text = (value) => value ?? "";
const protelDateTime = (value) => {
  const iso = isoFromDate(value);
  return iso ? `${iso}T00:00:00` : "";
};

// Linha de kioskReservations -> formato do Protel (pp_xml_ckit_findres),
// para o UIN Kiosk usar a resposta como hoje. IDDoc não existe na tabela.
export function toProtelReservation(row) {
  return {
    ReservationInfo: {
      ResNo: row.res_no,
      InternalResNo: row.internal_res_no,
      DateCI: isoFromDate(row.date_ci),
      DateCO: isoFromDate(row.date_co),
      Booker: text(row.booker),
      Company: text(row.company),
      Group: text(row.group_name),
      Others: text(row.others),
      Room: text(row.room),
      ResStatus: row.res_status,
      Notes: text(row.notes),
      hasCompanyVAT: row.has_company_vat ? 1 : 0,
      CompanyCountryID: row.company_country_id,
      CompanyCountryName: text(row.company_country_name),
      CompanyStreetAddress: text(row.company_street_address),
      CompanyZipCode: text(row.company_zip_code),
      CompanyCity: text(row.company_city),
      CompanyState: text(row.company_state),
      CompanyVatNo: text(row.company_vat_no),
      CompanyEmail: text(row.company_email),
      RoomStatus: text(row.room_status),
      RoomType: text(row.room_type),
      Adults: row.adults,
      Childs: row.childs,
      BlockedVatNO: row.blocked_vat_no ? 1 : 0,
      BlockedCVatNO: row.blocked_c_vat_no ? 1 : 0,
      RateCode: text(row.rate_code),
      Price: Number(row.price ?? 0),
      Total: Number(row.total ?? 0),
    },
    GuestInfo: {
      GuestDetails: {
        ProfileID: row.guest_profile_id ?? -1,
        Salution: text(row.guest_salutation),
        LastName: text(row.guest_last_name),
        FirstName: text(row.guest_first_name),
      },
      Address: {
        Country: text(row.guest_country),
        Street: text(row.guest_street),
        PostalCode: text(row.guest_postal_code),
        City: text(row.guest_city),
        Region: text(row.guest_region),
      },
      PersonalID: {
        DateOfBirth: protelDateTime(row.guest_date_of_birth),
        CountryOfBirth: text(row.guest_country_of_birth),
        Nationality: text(row.guest_nationality),
        NrDoc: text(row.guest_nr_doc),
        ExpDate: protelDateTime(row.guest_exp_date),
        Issue: text(row.guest_issue),
      },
      Contacts: {
        Email: text(row.guest_email),
        PhoneNumber: text(row.guest_phone_number),
        VatNo: text(row.guest_vat_no),
      },
    },
  };
}
