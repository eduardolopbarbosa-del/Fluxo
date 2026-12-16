"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Brand } from "../components";

const ERRS: Record<string, string> = {
  "Invalid login credentials": "E-mail ou senha incorretos.",
  "Email not confirmed": "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  "User already registered": "Já existe uma conta com esse e-mail. Entre com a sua senha.",
};

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(params.get("erro") === "link" ? { t: "err", m: "Esse link expirou ou já foi usado. Entre com e-mail e senha." } : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const sb = supabaseBrowser();
    if (mode === "entrar") {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) setMsg({ t: "err", m: ERRS[error.message] ?? error.message });
      else { router.replace("/"); router.refresh(); }
    } else {
      if (senha.length < 8) { setMsg({ t: "err", m: "Use uma senha com pelo menos 8 caracteres." }); setBusy(false); return; }
      const { data, error } = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
      if (error) setMsg({ t: "err", m: ERRS[error.message] ?? error.message });
      else if (data.session) { router.replace("/conectar"); router.refresh(); }
      else setMsg({ t: "ok", m: "Conta criada! Enviamos um link para o seu e-mail. Clique nele para confirmar e entrar." });
    }
    setBusy(false);
  }

  return (
    <main className="wrap" style={{ justifyContent: "center" }}>
      <Brand />
      <div>
        <h1>{mode === "entrar" ? "Entre na sua conta" : "Crie sua conta"}</h1>
        <p className="mut">Suas finanças conectadas ao banco, em um lugar só.</p>
      </div>
      <div className="seg" role="tablist">
        <button className={mode === "entrar" ? "on" : ""} onClick={() => { setMode("entrar"); setMsg(null); }}>Entrar</button>
        <button className={mode === "criar" ? "on" : ""} onClick={() => { setMode("criar"); setMsg(null); }}>Criar conta</button>
      </div>
      <form className="card" onSubmit={submit}>
        <label>E-mail<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Senha<input type="password" autoComplete={mode === "entrar" ? "current-password" : "new-password"} required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
        <button className="btn" disabled={busy}>{busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta"}</button>
      </form>
    </main>
  );
}
