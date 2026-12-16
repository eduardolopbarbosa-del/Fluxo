import "server-only";
import { pierre, userKeys } from "@/lib/pierre";

type Bal = { data: { total_balance?: number } };
type Bill = { data: { accounts: { name?: string; current_bill_amount?: number; due_date?: string }[] } };
type Accs = { data: { type: string }[] };

export type Resumo = { banks: { slot: number; bank: string; saldo: number | null; fatura: number | null; vence: string | null; cartao: string | null }[]; saldo: number; atualizado: string; erro?: string };

// Resumo por usuário: cada chamada usa apenas as chaves de quem está logado.
export async function resumo(userId: string): Promise<Resumo> {
  const keys = await userKeys(userId);
  const banks = await Promise.all(keys.map(async ({ slot, bank, key }) => {
    try {
      const [acc, bal] = await Promise.all([pierre<Accs>(key, "get-accounts"), pierre<Bal>(key, "get-balance")]);
      const hasCard = acc.data?.some((a) => a.type === "CREDIT");
      const bill = hasCard ? await pierre<Bill>(key, "get-bill").catch(() => null) : null;
      const b = bill?.data?.accounts?.[0];
      return { slot, bank, saldo: bal.data?.total_balance ?? 0, fatura: b?.current_bill_amount ?? null, vence: b?.due_date?.slice(0, 10) ?? null, cartao: b?.name ?? null };
    } catch {
      return { slot, bank, saldo: null, fatura: null, vence: null, cartao: null };
    }
  }));
  return { banks, saldo: banks.reduce((s, b) => s + (b.saldo ?? 0), 0), atualizado: new Date().toISOString(), erro: banks.some((b) => b.saldo === null) ? "Não consegui atualizar um dos bancos agora." : undefined };
}
