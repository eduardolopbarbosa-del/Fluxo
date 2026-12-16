"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Brand } from "../components";

type Meta = { slot: number; bank: string; key_last4: string };

export default function ConectarForm({ atual }: { atual: Meta[] }) {
  const router = useRouter();
  const k1 = atual.find((m) => m.slot === 1), k2 = atual.find((m) => m.slot === 2);
  const [key1, setKey1] = useState("");
  const [key2, setKey2] = useState("");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErro("");
    const r = await fetch("/api/chaves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key1, key2, keep1: !!k1 }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErro(j.erro ?? "Algo deu errado."); return; }
    setKey1(""); setKey2("");
    router.push("/"); router.refresh();
  }

  async function remover2() {
    setBusy(true);
    await fetch("/api/chaves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keep1: true, remove2: true }) });
    setBusy(false); router.refresh();
  }

  return (
    <main className="wrap">
      <Brand />
      <div>
        <h1>{k1 ? "Suas conexões" : "Conecte seu banco"}</h1>
        <p className="mut">O Fluxo usa a sua chave da API do Pierre (Open Finance) para ler seus dados. Ela fica criptografada e nunca aparece de novo, nem para você.</p>
      </div>
      <form className="card" onSubmit={salvar}>
        <label>
          Chave do banco principal
          <input type="password" autoComplete="off" spellCheck={false} placeholder={k1 ? `${k1.bank} · termina em ${k1.key_last4} (cole outra para trocar)` : "sk-…"} value={key1} onChange={(e) => setKey1(e.target.value)} required={!k1} />
        </label>
        <label>
          Chave do segundo banco <span className="small">(opcional)</span>
          <input type="password" autoComplete="off" spellCheck={false} placeholder={k2 ? `${k2.bank} · termina em ${k2.key_last4}` : "sk-… (de outra conta do Pierre)"} value={key2} onChange={(e) => setKey2(e.target.value)} />
        </label>
        {k2 && <button type="button" className="btn ghost" onClick={remover2} disabled={busy}>Desconectar {k2.bank}</button>}
        {erro && <div className="msg err">{erro}</div>}
        <button className="btn" disabled={busy || (!key1 && !key2)}>{busy ? "Testando a conexão…" : "Salvar e conectar"}</button>
        {k1 && <Link href="/" className="btn ghost">Voltar</Link>}
      </form>
      <div className="card">
        <h2>Onde pego a chave?</h2>
        <p className="mut">No site do Pierre (pierre.finance): conecte seu banco pelo Open Finance e gere uma chave de API. O banco é identificado sozinho. Para um segundo banco, use uma segunda conta do Pierre.</p>
      </div>
    </main>
  );
}
