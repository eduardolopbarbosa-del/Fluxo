import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";

// Só o que pode aparecer na tela: banco e 4 últimos dígitos. A chave nunca sai do servidor.
export async function keyMeta(userId: string) {
  const { data } = await supabaseAdmin().from("pierre_keys").select("slot, bank, key_last4").eq("user_id", userId).order("slot");
  return (data ?? []) as { slot: number; bank: string; key_last4: string }[];
}
