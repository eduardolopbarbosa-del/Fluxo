import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  await (await supabaseServer()).auth.signOut();
  return NextResponse.json({ ok: true });
}
