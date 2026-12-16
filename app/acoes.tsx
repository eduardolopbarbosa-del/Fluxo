"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Acoes() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function sair() {
    await supabaseBrowser().auth.signOut();
    router.replace("/login"); router.refresh();
  }
  async function excluir() {
    if (!confirm("Excluir sua conta? Isso apaga suas chaves e configurações e não dá para desfazer.")) return;
    setBusy(true);
    const r = await fetch("/api/conta", { method: "DELETE" });
    setBusy(false);
    if (r.ok) { router.replace("/login"); router.refresh(); } else alert("Não consegui excluir a conta agora.");
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <button className="btn ghost" onClick={() => router.refresh()}>Atualizar</button>
      <button className="btn ghost" onClick={sair}>Sair</button>
      <button className="btn danger" onClick={excluir} disabled={busy}>Excluir minha conta</button>
    </div>
  );
}
