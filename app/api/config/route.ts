import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { supabaseServer } from "@/lib/supabase/server";
import { getConfig, validConfig } from "@/lib/config";

export async function GET(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  return NextResponse.json(await getConfig(), { headers: { "Cache-Control": "private, no-store" } });
}

// Substitui as configurações do usuário logado.
export async function PUT(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  const body = await req.json().catch(() => null);
  if (!validConfig(body)) return NextResponse.json({ erro: "Arquivo de configurações inválido." }, { status: 400 });
  const sb = await supabaseServer();
  const { error } = await sb.from("user_settings").upsert({ user_id: g.user.id, data: body, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ erro: "Não consegui salvar. Tente de novo." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
