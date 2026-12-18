import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { keyMeta } from "@/lib/meta";
import { getConfig } from "@/lib/config";
import { dadosDoUsuario } from "@/lib/dados";
import TEMPLATE from "@/lib/app/template";
import { SPLASH, SPLASH_OUT } from "@/lib/app/splash";

const HEADERS = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" };

// Divide o app em: cabeçalho + <body> (enviado na hora, com a abertura) e o resto (enviado quando os dados ficam prontos).
const BODY_AT = TEMPLATE.indexOf("<body>") + "<body>".length;
const HEAD = TEMPLATE.slice(0, BODY_AT);
const REST = TEMPLATE.slice(BODY_AT);

const erroHtml = (msg: string) => `<div style="position:fixed;inset:0;z-index:10000;background:#0B0D12;color:#F2F4F8;font-family:system-ui;display:grid;place-items:center;padding:24px;text-align:center"><div><h2>${msg}</h2><p style="color:#8B93A7">Tente de novo em instantes.</p><p><a style="color:#4F7CFF" href="/painel">Tentar de novo</a> · <a style="color:#4F7CFF" href="/conectar">Conexões</a></p></div></div>`;

// O app completo do usuário logado, com os dados dele embutidos (nunca de outra conta).
export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  if (!(await keyMeta(user.id)).length) return NextResponse.redirect(new URL("/conectar", req.url));
  // Configuração lida aqui, ainda dentro do pedido deste usuário (cookie dele), antes de começar a enviar a página.
  const cfg = await getConfig();
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      ctrl.enqueue(enc.encode(HEAD + SPLASH)); // a abertura aparece imediatamente
      try {
        const dados = await dadosDoUsuario(user.id, cfg);
        const payload = JSON.stringify({ ...dados, prefs: cfg.prefs ?? null, uid: user.id, email: user.email }).replace(/</g, "\\u003c");
        ctrl.enqueue(enc.encode(REST.replace("__DATA__", () => payload).replace("</body>", SPLASH_OUT + "</body>")));
      } catch (e) {
        console.error("painel:", (e as Error).message);
        const msg = (e as Error).message === "CHAVE_INVALIDA" ? "O Pierre recusou sua chave. Confira em Conexões." : "Não consegui buscar seus dados no Pierre agora.";
        ctrl.enqueue(enc.encode(erroHtml(msg) + "</body></html>"));
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: HEADERS });
}
