"use client";
import { useState } from "react";
import { Brand } from "../components";

type Cfg = { contasFixas?: unknown[]; regras?: unknown[]; aportes?: unknown[]; planejamento?: Record<string, unknown> };

export default function Importar() {
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [nome, setNome] = useState("");
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function ler(f: File | undefined) {
    setMsg(null); setCfg(null);
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error();
      setCfg(j); setNome(f.name);
    } catch { setMsg({ t: "err", m: "Esse arquivo não é um arquivo de configurações do Fluxo." }); }
  }

  async function salvar() {
    setBusy(true);
    const r = await fetch("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ t: "err", m: j.erro ?? "Algo deu errado." }); return; }
    setMsg({ t: "ok", m: "Configurações importadas! Voltando para o app…" });
    location.replace("/painel?aviso=importado"); // volta sozinho para a tela inicial, com aviso
  }

  return (
    <main className="wrap">
      <Brand />
      <div>
        <h1>Importar configurações</h1>
        <p className="mut">Traga contas fixas, planejamento, aportes e regras de classificação de um arquivo do Fluxo. Isso substitui as configurações atuais da sua conta.</p>
      </div>
      <div className="card">
        <label>Arquivo (.json)<input type="file" accept="application/json,.json" onChange={(e) => ler(e.target.files?.[0])} /></label>
        {cfg && (
          <div className="msg ok">
            {nome}: {cfg.contasFixas?.length ?? 0} contas fixas · {cfg.regras?.length ?? 0} regras · {cfg.aportes?.length ?? 0} aportes · {Object.keys(cfg.planejamento ?? {}).length} mês(es) de planejamento
          </div>
        )}
        {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
        <button className="btn" disabled={!cfg || busy} onClick={salvar}>{busy ? "Salvando…" : "Importar para minha conta"}</button>
        <button type="button" className="btn ghost" onClick={() => location.replace("/painel")}>Voltar para o app</button>
      </div>
    </main>
  );
}
