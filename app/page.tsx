import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { keyMeta } from "@/lib/meta";
import { resumo } from "@/lib/resumo";
import { getConfig } from "@/lib/config";
import { Brand } from "./components";
import Acoes from "./acoes";


const R = (v: number | null) => (v === null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const dm = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

export default function Home() {
  return (
    <Suspense fallback={<main className="wrap"><Brand /><div className="hero"><span className="small">Carregando seus dados…</span><span className="num" style={{ opacity: .3 }}>R$ ••••</span></div></main>}>
      <Inner />
    </Suspense>
  );
}

async function Inner() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!(await keyMeta(user.id)).length) redirect("/conectar");
  const [r, cfg] = await Promise.all([resumo(user.id), getConfig()]);

  return (
    <main className="wrap">
      <div className="row"><Brand /><Link href="/conectar" className="small">Conexões</Link></div>
      <div className="hero">
        <span className="small" style={{ color: "#B9BFCC" }}>{r.banks.length > 1 ? "Saldo nas contas" : "Saldo na conta"}</span>
        <span className="num">{R(r.saldo)}</span>
        <span className="small" style={{ color: "#9DB8FF" }}>Atualizado agora · {user.email}</span>
      </div>
      {r.erro && <div className="msg err">{r.erro}</div>}
      <div className="card" style={{ gap: 0 }}>
        {r.banks.map((b) => (
          <div className="li" key={b.slot}>
            <span className="ico">{b.bank[0]}</span>
            <div style={{ flex: 1 }}>
              <b>{b.bank}</b>
              <div className="small">Conta {R(b.saldo)}{b.fatura !== null ? ` · fatura ${R(b.fatura)}${b.vence ? ` vence ${dm(b.vence)}` : ""}` : ""}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="row"><h2>Suas configurações</h2><Link href="/importar" className="small">Importar</Link></div>
        <p className="mut">{cfg.contasFixas || cfg.regras ? `${cfg.contasFixas?.length ?? 0} contas fixas · ${cfg.regras?.length ?? 0} regras de classificação · ${cfg.aportes?.length ?? 0} aportes · planejamento de ${Object.keys(cfg.planejamento ?? {}).length} mês(es)` : "Nenhuma configuração ainda. Importe um arquivo ou cadastre pelo app."}</p>
      </div>
      <div className="card">
        <h2>Em construção</h2>
        <p className="mut">Login e conexão com o banco funcionando. As telas completas do Fluxo (relatórios, cartões, compromissos, IA) entram na próxima etapa.</p>
      </div>
      <Acoes />
    </main>
  );
}
