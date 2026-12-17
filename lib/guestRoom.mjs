// Regras para associar um pedido do frontoffice ao quarto do hóspede.
// Funções puras, testadas em guestRoom.test.mjs.

// user_type_id dos utilizadores FO do tipo "Guest"
export const GUEST_USER_TYPE_ID = 1;

export const ROOM_NUMBER_MAX_LENGTH = 50;
export const GUEST_NAME_MAX_LENGTH = 300;

export function isGuestUser(user) {
  return Number(user?.user_type_id) === GUEST_USER_TYPE_ID;
}

function cleanText(value, maxLength) {
  if (value == null) return null;
  const text = String(value).trim();
  return text ? text.slice(0, maxLength) : null;
}

// Ordena as linhas do check-in: titular primeiro, depois pela ordem original.
function titularFirst(rows) {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aTitular = a.row?.guest_type === "titular" ? 0 : 1;
      const bTitular = b.row?.guest_type === "titular" ? 0 : 1;
      return aTitular - bTitular || a.index - b.index;
    })
    .map(({ row }) => row);
}

// Escolhe o quarto da reserva: prefere o titular e ignora valores vazios.
export function pickRoomNumber(rows) {
  if (!Array.isArray(rows)) return null;

  for (const row of titularFirst(rows)) {
    const room = cleanText(row?.room_number, ROOM_NUMBER_MAX_LENGTH);
    if (room) return room;
  }
  return null;
}

// Nome completo do hóspede (titular primeiro), ou null se não houver.
export function pickGuestName(rows) {
  if (!Array.isArray(rows)) return null;

  for (const row of titularFirst(rows)) {
    const name = [row?.guest_name, row?.guest_surname]
      .map((part) => cleanText(part, GUEST_NAME_MAX_LENGTH))
      .filter(Boolean)
      .join(" ");
    if (name) return name.slice(0, GUEST_NAME_MAX_LENGTH);
  }
  return null;
}

// Dados de hóspede a gravar no pedido. Para utilizadores que não são
// hóspedes, ou sem check-in sincronizado, os campos ficam a null.
export function buildGuestOrderInfo(user, rows) {
  if (!isGuestUser(user)) {
    return { room_number: null, guest_name: null };
  }
  return {
    room_number: pickRoomNumber(rows),
    guest_name: pickGuestName(rows),
  };
}

// Texto curto com o quarto, para mensagens (ex.: Staychat).
export function formatRoomSuffix(roomNumber) {
  return roomNumber ? ` - Quarto ${roomNumber}` : "";
}
