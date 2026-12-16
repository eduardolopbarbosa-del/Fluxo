import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { resumo } from "@/lib/resumo";


export async function GET(req: NextRequest) {
  const g = await guard(req); if (g.error) return g.error;
  return NextResponse.json(await resumo(g.user.id), { headers: { "Cache-Control": "private, no-store" } });
}
