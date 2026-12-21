import "server-only";
import { supabaseServer } from "@/lib/supabase/server";

export type Config = {
  versao?: number;
  contasFixas?: unknown[];
  planejamento?: Record<string, { receber?: number; guardar?: number }>;
  aportes?: unknown[];
  regras?: unknown[];
  ajustes?: Record<string, unknown>;
  ignorarParcelas?: string[];
  descricoes?: Record<string, string>;
  assinaturasAuto?: boolean;
  banco2SoCartao?: boolean;
  descontarPagamentoAdiantado?: boolean;
  prefs?: Record<string, unknown>;
  [k: string]: unknown;
};

// Lê as configurações do usuário logado (RLS garante que é só a dele).
export async function getConfig(): Promise<Config> {
  const sb = await supabaseServer();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return {};
  // Filtro explícito pelo usuário, além do RLS (dupla proteção).
  const { data } = await sb.from("user_settings").select("data").eq("user_id", u.user.id).maybeSingle();
  return (data?.data as Config) ?? {};
}

const MAX = 200_000;
export function validConfig(c: unknown): c is Config {
  if (!c || typeof c !== "object" || Array.isArray(c)) return false;
  if (JSON.stringify(c).length > MAX) return false;
  if (/sk-[A-Za-z0-9_-]{16,}/.test(JSON.stringify(c))) return false; // nunca guardar chave do Pierre aqui
  const x = c as Config;
  return (["contasFixas", "aportes", "regras", "ignorarParcelas"] as const).every((k) => x[k] === undefined || Array.isArray(x[k]));
}
