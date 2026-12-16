import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { supabaseServer } from "@/lib/supabase/server";
import { getConfig } from "@/lib/config";

// Preferências do app (nome, foto, tema, cor, limites, contas editadas…) salvas na conta, não no navegador.
export async function POST(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  const prefs = await req.json().catch(() => null);
  if (!prefs || typeof prefs !== "object" || Array.isArray(prefs) || JSON.stringify(prefs).length > 400_000)
    return NextResponse.json({ erro: "Preferências inválidas." }, { status: 400 });
  const atual = await getConfig();
  const sb = await supabaseServer();
  const { error } = await sb.from("user_settings").upsert({ user_id: g.user.id, data: { ...atual, prefs }, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ erro: "Não consegui salvar." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
