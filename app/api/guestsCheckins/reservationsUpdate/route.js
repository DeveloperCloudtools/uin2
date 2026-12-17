import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getRequestHotelConfig } from "@/lib/hotelConfig";
import {
  buildCheckReservationsUrl,
  buildUpdates,
  collectReservationNumbers,
} from "@/lib/guestsCheckinsSync.mjs";

// Tempo máximo de espera pela API do hotel
const EXTERNAL_API_TIMEOUT_MS = 15000;

const LOG = "[CHECKINS-UPDATE]";

// Atualiza GuestsCheckinsReservations com os dados da API do hotel.
// Sem autenticação: é chamado pela Homepage depois do login de um
// utilizador FO com user_type_id = 1. Devolve apenas contagens.
export async function POST() {
  try {
    const hotelConfig = await getRequestHotelConfig();

    console.log(`${LOG} Hotel:`, hotelConfig.subdomain);

    // 1. Recolher todos os reservation_number da tabela
    const rows = await prisma.guestsCheckinsReservations.findMany({
      select: { id: true, reservation_number: true, guest_id: true },
    });

    const reservationNumbers = collectReservationNumbers(rows);

    console.log(
      `${LOG} reservation_number a consultar:`,
      reservationNumbers.length
    );

    if (reservationNumbers.length === 0) {
      return NextResponse.json({
        success: true,
        updated_count: 0,
        not_found_count: 0,
      });
    }

    // 2. Pedir os dados à API do hotel
    const url = buildCheckReservationsUrl(
      hotelConfig.GUESTS_CHECKINS_API_HOST
    );

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      EXTERNAL_API_TIMEOUT_MS
    );

    let externalData;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservationNumber: reservationNumbers }),
        cache: "no-store",
        signal: controller.signal,
      });

      console.log(`${LOG} API do hotel HTTP status:`, response.status);

      if (!response.ok) {
        return NextResponse.json(
          {
            success: false,
            message: `A API do hotel respondeu com o estado ${response.status}.`,
          },
          { status: 502 }
        );
      }

      const rawBody = await response.text();

      try {
        externalData = JSON.parse(rawBody);
      } catch (parseError) {
        console.error(
          `${LOG} Resposta da API do hotel não é JSON válido (${rawBody.length} caracteres, content-length: ${response.headers.get("content-length")}):`,
          parseError.message
        );
        console.error(`${LOG} Fim da resposta:`, rawBody.slice(-300));

        return NextResponse.json(
          {
            success: false,
            message: "A API do hotel devolveu uma resposta inválida.",
          },
          { status: 502 }
        );
      }
    } catch (error) {
      console.error(`${LOG} Erro ao contactar a API do hotel:`, error);

      return NextResponse.json(
        {
          success: false,
          message:
            error.name === "AbortError"
              ? "A API do hotel não respondeu a tempo."
              : "Não foi possível contactar a API do hotel.",
        },
        { status: 502 }
      );
    } finally {
      clearTimeout(timeout);
    }

    // 3. Converter a resposta em updates (só as reservas devolvidas)
    const { updates, notFoundNumbers } = buildUpdates(rows, externalData);

    if (notFoundNumbers.length > 0) {
      console.log(
        `${LOG} reservation_number sem resposta (não alterados):`,
        notFoundNumbers
      );
    }

    // 4. Gravar numa transação (um update por registo)
    let updatedCount = 0;

    if (updates.length > 0) {
      const now = new Date();

      await prisma.$transaction(
        async (tx) => {
          for (const { id, data } of updates) {
            const result = await tx.guestsCheckinsReservations.updateMany({
              where: { id },
              data: { ...data, updated_at: now },
            });

            updatedCount += result.count;
          }
        },
        { timeout: 30000 }
      );
    }

    console.log(
      `${LOG} Concluído. Registos atualizados: ${updatedCount}, reservas não encontradas: ${notFoundNumbers.length}`
    );

    return NextResponse.json({
      success: true,
      updated_count: updatedCount,
      not_found_count: notFoundNumbers.length,
    });
  } catch (error) {
    console.error(`${LOG} Erro:`, error);

    return NextResponse.json(
      {
        success: false,
        message: "Não foi possível atualizar as reservas.",
      },
      { status: 500 }
    );
  }
}
