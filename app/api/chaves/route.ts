import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { supabaseAdmin } from "@/lib/supabase/server";
import { encrypt } from "@/lib/crypto";
import { checkKey, KEY_RE } from "@/lib/pierre";
import { limparCache } from "@/lib/dados";

// Salva/atualiza as chaves do Pierre do usuário logado (1 = banco principal, 2 = segundo banco, opcional).
export async function POST(req: NextRequest) {
  try { return await salvar(req); } catch (e) {
    const m = (e as Error).message || "";
    console.error("chaves:", m);
    if (m.includes("ENCRYPTION_KEY")) return NextResponse.json({ erro: "Configuração do site: a ENCRYPTION_KEY no Vercel está ausente ou inválida." }, { status: 500 });
    return NextResponse.json({ erro: `Erro no servidor: ${m.slice(0, 160)}` }, { status: 500 });
  }
}

async function salvar(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  const body = await req.json().catch(() => ({}));
  const keys: [number, string][] = ([[1, body.key1], [2, body.key2]] as [number, unknown][])
    .filter(([, k]) => typeof k === "string" && k.trim())
    .map(([s, k]) => [s, (k as string).trim()]);
  if (!keys.some(([s]) => s === 1) && !body.keep1) return NextResponse.json({ erro: "Informe a chave do banco principal." }, { status: 400 });
  for (const [s, k] of keys) if (!KEY_RE.test(k)) return NextResponse.json({ erro: `A chave ${s} não parece uma chave do Pierre (começa com sk-).` }, { status: 400 });

  const admin = supabaseAdmin();
  const banks: Record<number, string> = {};
  for (const [slot, k] of keys) {
    let info;
    try { info = await checkKey(k); } catch (e) {
      const m = (e as Error).message === "CHAVE_INVALIDA" ? `O Pierre recusou a chave ${slot}. Confira se copiou inteira e se ela está ativa.` : "Não consegui falar com o Pierre agora. Tente de novo em instantes.";
      return NextResponse.json({ erro: m }, { status: 400 });
    }
    const { error } = await admin.from("pierre_keys").upsert({ user_id: g.user.id, slot, key_enc: encrypt(k), key_last4: k.slice(-4), bank: info.bank });
    if (error) { console.error("upsert pierre_keys:", error.message); return NextResponse.json({ erro: `Erro ao salvar no banco de dados: ${error.message}` }, { status: 500 }); }
    banks[slot] = info.bank;
  }
  if (body.remove2) await admin.from("pierre_keys").delete().eq("user_id", g.user.id).eq("slot", 2);
  await limparCache(g.user.id);
  return NextResponse.json({ ok: true, banks });
}

export async function DELETE(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  await supabaseAdmin().from("pierre_keys").delete().eq("user_id", g.user.id);
  await limparCache(g.user.id);
  return NextResponse.json({ ok: true });
}
