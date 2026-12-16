import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { keyMeta } from "@/lib/meta";
import { getConfig } from "@/lib/config";
import { dadosDoUsuario } from "@/lib/dados";
import TEMPLATE from "@/lib/app/template";

const HEADERS = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" };

// O app completo do usuário logado, com os dados dele embutidos (nunca de outra conta).
export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  if (!(await keyMeta(user.id)).length) return NextResponse.redirect(new URL("/conectar", req.url));
  const cfg = await getConfig();
  try {
    const dados = await dadosDoUsuario(user.id, cfg);
    const payload = JSON.stringify({ ...dados, prefs: cfg.prefs ?? null, uid: user.id, email: user.email }).replace(/</g, "\\u003c");
    return new Response(TEMPLATE.replace("__DATA__", () => payload), { headers: HEADERS });
  } catch (e) {
    console.error("painel:", (e as Error).message);
    const msg = (e as Error).message === "CHAVE_INVALIDA" ? "O Pierre recusou sua chave. Confira em Conexões." : "Não consegui buscar seus dados no Pierre agora.";
    return new Response(`<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fluxo</title><body style="background:#0B0D12;color:#F2F4F8;font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><h2>${msg}</h2><p style="color:#8B93A7">Tente de novo em instantes.</p><p><a style="color:#4F7CFF" href="/painel">Tentar de novo</a> · <a style="color:#4F7CFF" href="/conectar">Conexões</a></p></div></body></html>`, { status: 502, headers: HEADERS });
  }
}
