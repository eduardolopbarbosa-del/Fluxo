import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import { dadosDoUsuario, configDoUsuario } from "@/lib/dados";

export const maxDuration = 300;

function autorizado(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

// Rotina diária (Vercel Cron, ~00:30 de Brasília): atualiza os dados de cada perfil, um por vez.
// Cada volta do laço usa só o user_id, as chaves e a configuração daquele perfil; nada é compartilhado entre voltas.
export async function GET(req: NextRequest) {
  if (!autorizado(req)) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  const { data, error } = await supabaseAdmin().from("pierre_keys").select("user_id").eq("slot", 1);
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });
  const ids = [...new Set((data ?? []).map((r) => r.user_id as string))];
  let ok = 0, falhas = 0;
  for (const userId of ids) {
    try {
      const cfg = await configDoUsuario(userId);
      await dadosDoUsuario(userId, cfg, true);
      ok++;
    } catch (e) {
      falhas++;
      console.error("cron: falhou um perfil:", (e as Error).message); // sem dados do perfil no log
    }
  }
  return NextResponse.json({ perfis: ids.length, ok, falhas });
}
