import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { getConfig } from "@/lib/config";
import { dadosDoUsuario } from "@/lib/dados";

// Botão "Atualizar": busca de novo no Pierre, ignorando o cache.
export async function POST(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  try {
    await dadosDoUsuario(g.user.id, await getConfig(), true);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("atualizar:", (e as Error).message);
    return NextResponse.json({ erro: "Não consegui falar com o Pierre agora. Tente de novo em instantes." }, { status: 502 });
  }
}
