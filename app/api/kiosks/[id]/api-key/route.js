import { prisma } from "@/lib/prisma";
import { generateApiKey, hashApiKey } from "@/lib/kiosks.mjs";
import { parseId } from "@/lib/kioskData";

// Gera uma nova chave de API. A anterior deixa de funcionar de imediato.
export async function POST(_request, context) {
  const { id } = await context.params;
  const kioskId = parseId(id);
  if (!kioskId) {
    return Response.json({ error: "Kiosk não encontrado." }, { status: 404 });
  }

  const apiKey = generateApiKey();
  try {
    await prisma.kiosks.update({
      where: { kiosk_id: kioskId },
      data: { api_key_hash: hashApiKey(apiKey) },
    });
    return Response.json({ api_key: apiKey });
  } catch (error) {
    if (error?.code === "P2025") {
      return Response.json({ error: "Kiosk não encontrado." }, { status: 404 });
    }
    console.error("KIOSK API KEY ERROR:", error);
    return Response.json(
      { error: "Não foi possível gerar a chave do kiosk." },
      { status: 500 }
    );
  }
}
