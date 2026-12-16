import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";

const BASE = "https://pierre.finance/tools/api";
export const KEY_RE = /^sk-[A-Za-z0-9_-]{16,}$/;

export async function pierre<T = unknown>(key: string, endpoint: string): Promise<T> {
  const r = await fetch(`${BASE}/${endpoint}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
  if (r.status === 401 || r.status === 403) throw new Error("CHAVE_INVALIDA");
  if (!r.ok) throw new Error(`PIERRE_${r.status}`);
  return r.json() as Promise<T>;
}

type Account = { id: string; type: string; name?: string; connectorName?: string };

// Testa a chave e descobre o banco conectado.
export async function checkKey(key: string) {
  const res = await pierre<{ data: Account[] }>(key, "get-accounts");
  const accs = res.data ?? [];
  const bank = accs.find((a) => a.connectorName)?.connectorName ?? "Banco";
  return { bank: bank.replace(/^Banco\s+|\s+(Pessoa Física|PF)$/g, "").trim(), hasCard: accs.some((a) => a.type === "CREDIT"), accounts: accs.length };
}

// Chaves do usuário, descriptografadas só aqui no servidor.
export async function userKeys(userId: string) {
  const { data, error } = await supabaseAdmin().from("pierre_keys").select("slot, key_enc, bank").eq("user_id", userId).order("slot");
  if (error) throw error;
  return (data ?? []).map((r) => ({ slot: r.slot as number, bank: r.bank as string, key: decrypt(r.key_enc as string) }));
}
