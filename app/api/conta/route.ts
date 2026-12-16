import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

// Exclui a conta: apaga o usuário, e o banco apaga junto as chaves e configurações (on delete cascade).
export async function DELETE(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  const { error } = await supabaseAdmin().auth.admin.deleteUser(g.user.id);
  if (error) return NextResponse.json({ erro: "Não consegui excluir a conta." }, { status: 500 });
  await (await supabaseServer()).auth.signOut();
  return NextResponse.json({ ok: true });
}
