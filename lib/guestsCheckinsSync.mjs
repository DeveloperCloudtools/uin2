// Sincronização dos hóspedes de GuestsCheckinsReservations com a API do hotel.
// Funções puras: recolher os reservation_number, montar o URL e converter a
// resposta em updates para a base de dados.

export const CHECK_RESERVATIONS_PATH = "/uin/checkreservations";

const MAX_GUEST_ID = 2147483647;

// Tamanhos das colunas VARCHAR em GuestsCheckinsReservations
const COLUMN_LENGTHS = {
  reservation_number: 100,
  room_number: 50,
  reservation_status: 100,
  guest_name: 150,
  guest_surname: 150,
  nationality: 100,
  country: 100,
  email: 255,
  phone_number: 50,
};

// Converter um valor num guest_id válido (inteiro positivo) ou null
export function toGuestId(value) {
  if (value === null || value === undefined || value === "") return null;

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number <= 0 || number > MAX_GUEST_ID) {
    return null;
  }

  return number;
}

// Converter um valor num reservation_number válido (texto não vazio) ou null.
// Aceita números (ex.: ReservationNumber 5881 na resposta) e devolve sempre texto.
export function toReservationNumber(value) {
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  if (typeof value !== "string" && typeof value !== "number") return null;

  const text = String(value).trim();

  if (!text || text.length > COLUMN_LENGTHS.reservation_number) return null;

  return text;
}

// reservation_number únicos e válidos dos registos da tabela
export function collectReservationNumbers(rows) {
  const numbers = new Set();

  for (const row of Array.isArray(rows) ? rows : []) {
    const number = toReservationNumber(row?.reservation_number);
    if (number !== null) numbers.add(number);
  }

  return [...numbers];
}

// URL da API externa: http://<host>/uin/checkreservations
export function buildCheckReservationsUrl(host) {
  if (typeof host !== "string" || !host.trim()) {
    throw new Error("GUESTS_CHECKINS_API_HOST não está configurado.");
  }

  const cleanHost = host
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

  let url;

  try {
    url = new URL(`http://${cleanHost}${CHECK_RESERVATIONS_PATH}`);
  } catch (error) {
    throw new Error(`GUESTS_CHECKINS_API_HOST inválido: ${host}`, {
      cause: error,
    });
  }

  if (url.pathname !== CHECK_RESERVATIONS_PATH) {
    throw new Error(`GUESTS_CHECKINS_API_HOST inválido: ${host}`);
  }

  return url.toString();
}

// undefined = não alterar; null = limpar; string = novo valor
function parseText(value, maxLength) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string" && typeof value !== "number") return undefined;

  const text = String(value).trim();
  if (!text) return null;

  return maxLength ? text.slice(0, maxLength) : text;
}

// Aceita "2025-12-22" e "2001-01-11T00:00:00" (sem fuso → UTC, como em reservation)
function parseDate(value) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;

  const trimmed = value.trim();
  let normalized = trimmed;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    normalized = `${trimmed}T00:00:00Z`;
  } else if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
    normalized = `${trimmed}Z`;
  }

  const date = new Date(normalized);

  // Data inválida: não altera o valor guardado
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function parseCount(value) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number < 0 || number > MAX_GUEST_ID) {
    return undefined;
  }

  return number;
}

function first(list) {
  return Array.isArray(list) && list.length > 0 && list[0] && typeof list[0] === "object"
    ? list[0]
    : {};
}

function removeUndefined(data) {
  for (const key of Object.keys(data)) {
    if (data[key] === undefined) delete data[key];
  }

  return data;
}

// Campos da reserva, comuns a todos os hóspedes da reserva.
// Campos ausentes ou inválidos ficam de fora (não são alterados).
export function mapReservationToUpdate(reservationInfo) {
  const reservation =
    reservationInfo && typeof reservationInfo === "object" ? reservationInfo : {};

  return removeUndefined({
    room_number: parseText(reservation.Room, COLUMN_LENGTHS.room_number),
    checkin_date: parseDate(reservation.DateCI),
    checkout_date: parseDate(reservation.DateCO),
    reservation_adults: parseCount(reservation.Adults),
    reservation_childs: parseCount(reservation.Childs),
    reservation_status: parseText(
      reservation.resStatus,
      COLUMN_LENGTHS.reservation_status
    ),
  });
}

// Campos de um hóspede da resposta, identificado pelo ProfileID (= guest_id).
// Campos ausentes ou inválidos ficam de fora (não são alterados).
export function mapGuestToUpdate(guestInfo) {
  const details = first(guestInfo?.GuestDetails);
  const address = first(guestInfo?.Address);
  const personal = first(guestInfo?.PersonalID);
  const contacts = first(guestInfo?.Contacts);

  const guestId = toGuestId(details.ProfileID);
  if (guestId === null) return null;

  const data = removeUndefined({
    guest_name: parseText(details.FirstName, COLUMN_LENGTHS.guest_name),
    guest_surname: parseText(details.LastName, COLUMN_LENGTHS.guest_surname),
    birth_date: parseDate(personal.DateOfBirth),
    nationality: parseText(personal.Nationality, COLUMN_LENGTHS.nationality),
    country: parseText(address.Country, COLUMN_LENGTHS.country),
    email: parseText(contacts.Email, COLUMN_LENGTHS.email),
    phone_number: parseText(contacts.PhoneNumber, COLUMN_LENGTHS.phone_number),
  });

  return { guest_id: guestId, data };
}

// Gerar um update por registo da tabela cuja reserva veio na resposta.
// rows: [{ id, reservation_number, guest_id }]
// - Os campos da reserva (identificada por ReservationNumber) aplicam-se a todos os
//   registos com esse reservation_number.
// - Os campos do hóspede aplicam-se ao registo dessa reserva com o mesmo
//   guest_id (ProfileID).
// As reservas pedidas que não vierem ficam em notFoundNumbers e não são alteradas.
export function buildUpdates(rows, response) {
  const requested = new Set(collectReservationNumbers(rows));

  const entries = Array.isArray(response)
    ? response
    : response && typeof response === "object"
      ? [response]
      : [];

  // reservation_number -> { reservation, guests: Map<guest_id, data> }
  const byReservation = new Map();

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;

    const reservationInfo = first(entry.ReservationInfo);
    const number = toReservationNumber(reservationInfo.ReservationNumber);

    if (number === null || !requested.has(number)) continue;

    const current = byReservation.get(number) ?? {
      reservation: {},
      guests: new Map(),
    };

    // Se a mesma reserva ou perfil vier repetido, prevalece o último
    Object.assign(current.reservation, mapReservationToUpdate(reservationInfo));

    const guests = Array.isArray(entry.GuestInfo) ? entry.GuestInfo : [];

    for (const guestInfo of guests) {
      const guest = mapGuestToUpdate(guestInfo);
      if (!guest) continue;

      current.guests.set(guest.guest_id, {
        ...(current.guests.get(guest.guest_id) ?? {}),
        ...guest.data,
      });
    }

    byReservation.set(number, current);
  }

  const updates = [];

  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.id === undefined || row?.id === null) continue;

    const number = toReservationNumber(row.reservation_number);
    const found = number === null ? undefined : byReservation.get(number);
    if (!found) continue;

    const guestId = toGuestId(row.guest_id);
    const data = {
      ...found.reservation,
      ...(guestId === null ? {} : (found.guests.get(guestId) ?? {})),
    };

    if (Object.keys(data).length === 0) continue;

    updates.push({ id: row.id, data });
  }

  const notFoundNumbers = [...requested].filter((n) => !byReservation.has(n));

  return { updates, notFoundNumbers };
}
