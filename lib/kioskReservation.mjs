// Regras da API de reserva usada pelos kiosks (GuestsCheckinsReservations).

// Converte datas para DateTime do Prisma. Sem fuso horário assume UTC.
export function parseDate(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error("Invalid date format");
  }

  const trimmed = value.trim();
  let normalized;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    normalized = `${trimmed}T00:00:00Z`;
  } else if (/(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
    normalized = trimmed;
  } else {
    normalized = `${trimmed}Z`;
  }

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date: " + value);
  }

  return date;
}

// Valida campos numéricos inteiros não negativos.
export function parseInteger(value, max = 2147483647) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number < 0 || number > max) {
    throw new Error("Invalid integer value");
  }

  return number;
}

// Compara textos sem acentos nem maiúsculas.
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function validateReservationLookup(params) {
  const reservationNumber = String(params?.reservation_number ?? "").trim();
  const surname = String(params?.surname ?? "").trim();
  if (!reservationNumber || reservationNumber.length > 100) {
    return { error: "Indique o número da reserva." };
  }
  if (!surname || surname.length > 150) {
    return { error: "Indique o apelido de um dos hóspedes." };
  }
  return { data: { reservationNumber, surname } };
}

// O apelido tem de corresponder a um hóspede da reserva.
export function surnameMatches(rows, surname) {
  const expected = normalizeText(surname);
  return rows.some((row) => {
    const rowSurname = normalizeText(row.guest_surname);
    if (!rowSurname) return false;
    return (
      rowSurname === expected ||
      rowSurname.split(" ").includes(expected)
    );
  });
}

function serializeGuest(row) {
  return {
    id: row.id,
    guest_id: row.guest_id,
    guest_type: row.guest_type,
    guest_name: row.guest_name,
    guest_surname: row.guest_surname,
    birth_date: row.birth_date,
    gender: row.gender,
    nationality: row.nationality,
    country: row.country,
    email: row.email,
    phone_number: row.phone_number,
  };
}

// Agrupa as linhas de GuestsCheckinsReservations numa única reserva.
export function groupReservation(rows) {
  if (!rows.length) return null;
  const guests = [...rows].sort((a, b) => {
    if (a.guest_type !== b.guest_type) {
      return a.guest_type === "titular" ? -1 : 1;
    }
    return a.id - b.id;
  });
  const main = guests[0];
  return {
    reservation_number: main.reservation_number,
    room_number: main.room_number,
    checkin_date: main.checkin_date,
    checkout_date: main.checkout_date,
    reservation_adults: main.reservation_adults,
    reservation_childs: main.reservation_childs,
    reservation_status: main.reservation_status,
    guests: guests.map(serializeGuest),
  };
}

const GUEST_TEXT_FIELDS = {
  guest_name: 150,
  guest_surname: 150,
  gender: 10,
  nationality: 100,
  country: 100,
  email: 255,
  phone_number: 50,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Valida a atualização dos hóspedes. Só os campos enviados são alterados.
export function validateReservationUpdate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Dados inválidos." };
  }

  const reservationNumber =
    typeof body.reservation_number === "string"
      ? body.reservation_number.trim()
      : "";
  if (!reservationNumber || reservationNumber.length > 100) {
    return { error: "Indique o número da reserva." };
  }

  if (!Array.isArray(body.guests) || body.guests.length === 0) {
    return { error: "Indique os hóspedes a atualizar." };
  }

  const guests = [];
  const seenIds = new Set();
  for (const guest of body.guests) {
    if (!guest || typeof guest !== "object" || Array.isArray(guest)) {
      return { error: "Dados de hóspede inválidos." };
    }
    const id = guest.id;
    if (!Number.isSafeInteger(id) || id <= 0 || seenIds.has(id)) {
      return { error: "Identificador de hóspede inválido." };
    }
    seenIds.add(id);

    const data = {};
    for (const [field, maxLength] of Object.entries(GUEST_TEXT_FIELDS)) {
      if (!(field in guest)) continue;
      const value = guest[field];
      if (value === null || value === "") {
        data[field] = null;
        continue;
      }
      if (typeof value !== "string" || value.trim().length > maxLength) {
        return { error: `O campo ${field} é inválido.` };
      }
      data[field] = value.trim();
    }

    if (data.email && !EMAIL_PATTERN.test(data.email)) {
      return { error: "O email não é válido." };
    }

    if ("birth_date" in guest) {
      try {
        data.birth_date = parseDate(guest.birth_date);
      } catch {
        return { error: "A data de nascimento não é válida." };
      }
    }

    guests.push({ id, data });
  }

  return { data: { reservationNumber, guests } };
}
