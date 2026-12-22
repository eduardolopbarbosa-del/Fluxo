import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { userKeys } from "@/lib/pierre";
import { buildData } from "@/lib/build";
import type { Config } from "@/lib/config";

const MAX_IDADE_MS = 6 * 60 * 60 * 1000;
// Mude quando a forma de montar os dados mudar: o cache antigo é descartado automaticamente.
const VERSAO_DADOS = 11;

// Último horário em que o Pierre já deve ter sincronizado (todo dia ~00:05–00:10 de Brasília; usamos 00:15).
function ultimaSync(agora = new Date()) {
  const brt = new Date(agora.getTime() - 3 * 3600_000); // Brasília = UTC-3
  const sync = Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate(), 0, 15) + 3 * 3600_000;
  return sync <= agora.getTime() ? sync : sync - 86400_000;
}

// Cache vale se tem menos de 6h E foi feito depois da última sincronização do Pierre.
const cacheValido = (fetchedAt: string) => {
  const t = new Date(fetchedAt).getTime();
  return Date.now() - t < MAX_IDADE_MS && t >= ultimaSync();
};

// Dados do app de UM usuário: sempre lidos/gravados pelo user_id dele, com as chaves e a configuração dele.
export async function dadosDoUsuario(userId: string, cfg: Config, forcar = false) {
  const admin = supabaseAdmin();
  if (!forcar) {
    const { data } = await admin.from("user_cache").select("data, fetched_at").eq("user_id", userId).maybeSingle();
    if (data && cacheValido(data.fetched_at as string) && (data.data as { __v?: number })?.__v === VERSAO_DADOS) return data.data as Record<string, unknown>;
  }
  const d = { ...(await buildData(await userKeys(userId), cfg)), __v: VERSAO_DADOS };
  await admin.from("user_cache").upsert({ user_id: userId, data: d, fetched_at: new Date().toISOString() });
  return d as unknown as Record<string, unknown>;
}

export async function limparCache(userId: string) {
  await supabaseAdmin().from("user_cache").delete().eq("user_id", userId);
}

// Configuração de um usuário específico, lida pelo servidor (usado na rotina diária, sem sessão).
export async function configDoUsuario(userId: string): Promise<Config> {
  const { data } = await supabaseAdmin().from("user_settings").select("data").eq("user_id", userId).maybeSingle();
  return (data?.data as Config) ?? {};
}
