import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { buildGuestOrderInfo, isGuestUser } from "@/lib/guestRoom.mjs";

export async function getFoSessionUser(database = prisma) {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("userFOSession")?.value;

  if (!sessionToken) return null;

  return database.users_FO.findFirst({
    where: {
      session_token: sessionToken,
      session_expires_at: { gt: new Date() },
    },
    select: {
      id: true,
      email: true,
      user_type_id: true,
      reservation_number: true,
    },
  });
}

// Quarto e nome do hóspede (utilizadores FO do tipo 1), lidos do check-in
// sincronizado pelo reservation_number. Uso apenas no servidor.
export async function getFoGuestOrderInfo(user, database = prisma) {
  const reservationNumber = user?.reservation_number?.trim();
  if (!isGuestUser(user) || !reservationNumber) {
    return buildGuestOrderInfo(user, []);
  }

  const rows = await database.guestsCheckinsReservations.findMany({
    where: { reservation_number: reservationNumber },
    select: {
      guest_type: true,
      room_number: true,
      guest_name: true,
      guest_surname: true,
    },
    orderBy: { id: "asc" },
  });

  return buildGuestOrderInfo(user, rows);
}
