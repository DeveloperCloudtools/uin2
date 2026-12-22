import { prisma } from "@/lib/prisma";
import {
  KIOSK_RESERVATIONS_BATCH_MAX,
  dateFromIso,
  lisbonToday,
  matchesReservationsToken,
  prepareReservationBatch,
} from "@/lib/kioskReservations.mjs";

// Recebe do UIN Kiosk um bloco de reservas (formato pp_xml_ckit_findres do
// Protel) e grava-as em kioskReservations, com upsert pelo res_no.
// Autenticado com o header Authorization: <KIOSK_RESERVATIONS_TOKEN>.
// Responde { received, inserted, updated, rejected: [{ index, resNo, error }] }.
export async function POST(request) {
  const expected = process.env.KIOSK_RESERVATIONS_TOKEN;
  if (!expected) {
    console.error("KIOSK RESERVATIONS CONFIG ERROR: KIOSK_RESERVATIONS_TOKEN em falta.");
    return Response.json(
      { error: "A importação de reservas não está configurada." },
      { status: 500 }
    );
  }
  if (!matchesReservationsToken(request.headers.get("authorization"), expected)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  const records = await request.json().catch(() => null);
  if (!Array.isArray(records) || !records.length) {
    return Response.json(
      { error: "O corpo tem de ser um array de reservas." },
      { status: 400 }
    );
  }
  if (records.length > KIOSK_RESERVATIONS_BATCH_MAX) {
    return Response.json(
      { error: `Envie no máximo ${KIOSK_RESERVATIONS_BATCH_MAX} reservas por pedido.` },
      { status: 400 }
    );
  }

  const today = lisbonToday();
  const { rows, rejected } = prepareReservationBatch(records, today);

  try {
    // Reservas cujo check-out já passou são apagadas (dados pessoais).
    await prisma.kioskReservations.deleteMany({
      where: { date_co: { lt: dateFromIso(today) } },
    });

    const existing = rows.length
      ? await prisma.kioskReservations.findMany({
          where: {
            OR: [
              { res_no: { in: rows.map(({ row }) => row.res_no) } },
              { internal_res_no: { in: rows.map(({ row }) => row.internal_res_no) } },
            ],
          },
          select: { res_no: true, internal_res_no: true },
        })
      : [];
    const existingResNos = new Set(existing.map((item) => item.res_no));
    const resNoByInternal = new Map(
      existing.map((item) => [item.internal_res_no.toUpperCase(), item.res_no])
    );

    // O InternalResNo é único: recusar se já pertencer a outra reserva.
    const toCreate = [];
    const toUpdate = [];
    for (const { index, row } of rows) {
      const owner = resNoByInternal.get(row.internal_res_no);
      if (owner !== undefined && owner !== row.res_no) {
        rejected.push({
          index,
          resNo: row.res_no,
          error: `InternalResNo já pertence à reserva ${owner}.`,
        });
      } else if (existingResNos.has(row.res_no)) {
        toUpdate.push(row);
      } else {
        toCreate.push(row);
      }
    }

    const updatedAt = new Date();
    await prisma.$transaction(
      async (transaction) => {
        if (toCreate.length) {
          await transaction.kioskReservations.createMany({ data: toCreate });
        }
        for (const row of toUpdate) {
          await transaction.kioskReservations.update({
            where: { res_no: row.res_no },
            data: { ...row, updated_at: updatedAt },
          });
        }
      },
      { timeout: 30_000 }
    );

    return Response.json({
      received: records.length,
      inserted: toCreate.length,
      updated: toUpdate.length,
      rejected: rejected.sort((a, b) => a.index - b.index),
    });
  } catch (error) {
    console.error("KIOSK RESERVATIONS INSERT ERROR:", error);
    return Response.json(
      { error: "Não foi possível gravar as reservas." },
      { status: 500 }
    );
  }
}
