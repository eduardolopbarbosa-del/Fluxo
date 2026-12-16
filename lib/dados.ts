import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { userKeys } from "@/lib/pierre";
import { buildData } from "@/lib/build";
import type { Config } from "@/lib/config";

const MAX_IDADE_MS = 6 * 60 * 60 * 1000; // o Pierre sincroniza 1x por dia; 6h de cache basta

// Dados do app do usuário: usa o cache se for recente; senão busca no Pierre e guarda.
export async function dadosDoUsuario(userId: string, cfg: Config, forcar = false) {
  const admin = supabaseAdmin();
  if (!forcar) {
    const { data } = await admin.from("user_cache").select("data, fetched_at").eq("user_id", userId).maybeSingle();
    if (data && Date.now() - new Date(data.fetched_at as string).getTime() < MAX_IDADE_MS) return data.data as Record<string, unknown>;
  }
  const d = await buildData(await userKeys(userId), cfg);
  await admin.from("user_cache").upsert({ user_id: userId, data: d, fetched_at: new Date().toISOString() });
  return d as unknown as Record<string, unknown>;
}

export async function limparCache(userId: string) {
  await supabaseAdmin().from("user_cache").delete().eq("user_id", userId);
}
