import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";

// Exige usuário logado e bloqueia chamadas vindas de outros sites.
export async function guard(req: NextRequest) {
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    if (!origin || new URL(origin).host !== req.headers.get("host")) {
      return { error: NextResponse.json({ erro: "Origem não permitida." }, { status: 403 }) };
    }
  }
  const user = await getUser();
  if (!user) return { error: NextResponse.json({ erro: "Faça login de novo." }, { status: 401 }) };
  return { user };
}
