import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { encrypt, decrypt } from "@/lib/crypto";

// Confere a configuração do servidor sem mostrar nenhum valor secreto. Só para usuário logado.
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  const out: Record<string, string> = {};
  out.supabase_url = process.env.NEXT_PUBLIC_SUPABASE_URL ? "ok" : "faltando";
  out.anon_key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "ok" : "faltando";
  out.service_key = process.env.SUPABASE_SERVICE_ROLE_KEY ? "ok" : "faltando";
  out.cron_secret = (process.env.CRON_SECRET ?? "").length >= 16 ? "ok" : "faltando ou curta";
  out.cache_seu_perfil = "—";
  try { out.encryption_key = decrypt(encrypt("teste")) === "teste" ? "ok" : "falhou"; } catch (e) { out.encryption_key = (e as Error).message; }
  try {
    const { error } = await supabaseAdmin().from("pierre_keys").select("slot").limit(1);
    out.tabela_chaves = error ? `erro: ${error.message}` : "ok";
  } catch (e) { out.tabela_chaves = `erro: ${(e as Error).message}`; }
  try {
    const r = await fetch("https://pierre.finance/tools/api/get-accounts", { headers: { Authorization: "Bearer sk-teste" }, cache: "no-store" });
    out.pierre = `respondeu ${r.status}`;
  } catch (e) { out.pierre = `sem conexão: ${(e as Error).message}`; }
  try {
    const { data: c0 } = await supabaseAdmin().from("user_cache").select("fetched_at").eq("user_id", g.user.id).maybeSingle();
    out.cache_seu_perfil = c0 ? `atualizado em ${new Date(c0.fetched_at as string).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "ainda vazio";
  } catch { out.cache_seu_perfil = "erro ao ler"; }
  try {
    const { getConfig } = await import("@/lib/config");
    const cfg = await getConfig();
    out.config_contas_fixas = String((cfg.contasFixas ?? []).length);
    out.config_regras = String((cfg.regras ?? []).length);
    out.config_aportes_de_cobranca = ((cfg as Record<string, unknown>).aportesDeCobranca as { nome: string }[] | undefined)?.map((a) => a.nome).join(", ") || "nenhum (importe o fluxo_config.json mais recente)";
  } catch { out.config_contas_fixas = "erro ao ler"; }
  // Isolamento: com a sessão do próprio usuário (como o navegador), tenta ler as tabelas.
  const sb = await supabaseServer();
  const k = await sb.from("pierre_keys").select("user_id");
  out.isolamento_chaves = k.error || !(k.data ?? []).length ? "ok (navegador não lê chaves)" : "FALHA: chaves visíveis";
  const c = await sb.from("user_cache").select("user_id");
  out.isolamento_cache = c.error || !(c.data ?? []).length ? "ok (navegador não lê cache)" : "FALHA: cache visível";
  const s = await sb.from("user_settings").select("user_id");
  const outros = (s.data ?? []).filter((r) => r.user_id !== g.user.id).length;
  out.isolamento_config = s.error ? `erro: ${s.error.message}` : outros ? `FALHA: vê ${outros} conta(s) de outras pessoas` : `ok (só a sua: ${(s.data ?? []).length} linha)`;
  return NextResponse.json(out, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" } });
}
