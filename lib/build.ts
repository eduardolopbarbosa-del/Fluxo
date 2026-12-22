import "server-only";
import { pierre } from "@/lib/pierre";
import type { Config } from "@/lib/config";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

const r2 = (v: number) => Math.round(v * 100) / 100;
const ws = (s: string) => s.replace(/\s+/g, " ").trim();
const isUpper = (s: string) => /[A-Za-zÀ-ÿ]/.test(s) && s === s.toUpperCase();
const isLower = (s: string) => /[A-Za-zÀ-ÿ]/.test(s) && s === s.toLowerCase();
const title = (s: string) => s.toLowerCase().replace(/(^|[^a-zà-ÿ])([a-zà-ÿ])/g, (_, p, c) => p + c.toUpperCase());

// Nome amigável da movimentação (mesmo do app original).
// Fatura em largura fixa (ex.: "NOME DA LOJA          CIDADE        BRA"): nome nos 22 primeiros caracteres.
const fixedWidth = (desc: string) => desc.length >= 36 && /\s[A-Z]{3}$/.test(desc.trimEnd());
export function clean(desc: string): string {
  const full = ws(desc);
  let m = full.match(/^PIX ENVIADO (.+)/i); if (m) return "Pix para " + title(m[1]);
  m = full.match(/^PIX RECEBIDO (.+)/i); if (m) return "Pix de " + title(m[1]);
  m = full.match(/^DEBITO VISA ELECTRON BRASIL(?: \d+\/\d+)? (.+)/i); if (m) return clean(m[1]);
  const parts = desc.trim().split(/\s{2,}/);
  let d = fixedWidth(desc) ? ws(desc.slice(0, 22)) : ws(parts.length > 1 && parts[0].length >= 3 ? parts[0] : desc);
  const rules: [RegExp, string][] = [[/^UBER.*/i, "Uber"], [/^DL\s+UBERRIDES.*/i, "Uber"], [/^99\*?$/i, "99"], [/^IFD\*?\s?IFOOD CLUB/i, "iFood Club"], [/^IFD\*?\s?iFood/i, "iFood"],
    [/^PAGAMENTO (DE FATURA|CARTAO CREDITO|ON LINE).*/i, "Pagamento da fatura"], [/^LIQUIDO DE VENCIMENTO.*/i, "Salário"], [/^APPLE\.COM\/BILL/i, "Apple"], [/^GOOGLE\*?PLAY/i, "Google Play"],
    [/^RESGATE CDB\/RDB/i, "Resgate CDB"], [/^APLICACAO CDB\/RDB/i, "Aplicação CDB"], [/^SHEIN.*/i, "Shein"], [/^SHOPEE.*/i, "Shopee"], [/^ANTHROPIC.*/i, "Claude (Anthropic)"],
    [/^WELLHUB.*/i, "Wellhub"], [/^IOF INTERNACIONAL/i, "IOF internacional"], [/^TIM\*TIM/i, "TIM"], [/^INDITEX.*/i, "Zara (Inditex)"]];
  for (const [re, out] of rules) if (re.test(d)) return out;
  m = d.match(/^IFD\*?\s?(.+)/i); if (m) return "iFood · " + title(m[1]);
  m = d.match(/^DEBITO VISA ELECTRON BRASIL \d+\/\d+ (.+)/i); if (m) d = m[1];
  return isUpper(d) || isLower(d) ? title(d) : d;
}

// Categoria quando o Pierre não manda nenhuma.
const CAT_FALLBACK: [RegExp, string][] = [[/ANTHROPIC|OPENAI|NETFLIX|SPOTIFY|APPLE\.COM|GOOGLE\*/i, "Assinaturas"], [/WELLHUB|GYMPASS|SMARTFIT|ACADEMIA/i, "Academia"],
  [/MERCADO ?LIVRE|SHOPEE|AMAZON|SHEIN|ALIEXPRESS/i, "Compras online"], [/TICKET|SYMPLA|INGRESSO/i, "Lazer"], [/UBER|99APP|^99/i, "Táxi e transporte privado urbano"], [/IFD\*|IFOOD/i, "Delivery de alimentos"]];

// Categoria errada vinda do banco para estabelecimentos conhecidos.
const CAT_FIX: [RegExp, string][] = [[/MASTER ?FOOD/i, "Restaurantes, bares e lanchonetes"]];

// ---------- regras do usuário (config) ----------
type Regra = { nome?: string; se?: Record<string, Any>; entao?: Record<string, Any> };
export function compileRegras(cfg: Config) {
  return ((cfg.regras ?? []) as Regra[]).map((r) => {
    const se = r.se ?? {};
    let texto: RegExp | null = null, cat: RegExp | null = null;
    try { texto = se.texto ? new RegExp(se.texto, "i") : null; cat = se.categoria ? new RegExp(se.categoria, "i") : null; } catch { return null; }
    return { se, entao: r.entao ?? {}, texto, cat };
  }).filter(Boolean) as { se: Record<string, Any>; entao: Record<string, Any>; texto: RegExp | null; cat: RegExp | null }[];
}

// o: objeto com n, raw, v, e categoria em "c" (movimentação) ou "cat" (item de fatura/parcela)
export function aplicar(o: Any, regras: ReturnType<typeof compileRegras>, ajustes: Record<string, Any>) {
  const ck = "c" in o ? "c" : "cat";
  if (o.id && ajustes[o.id]) { const a = ajustes[o.id]; if (a.tipo) o.k = a.tipo; if (a.categoria) o[ck] = a.categoria; }
  for (const r of regras) {
    const s = r.se, alvo = `${o.raw ?? ""} ${o.n ?? ""}`, v = Math.abs(o.v ?? o.parc ?? 0);
    if (r.texto && !r.texto.test(alvo)) continue;
    if (r.cat && !r.cat.test(String(o[ck] ?? ""))) continue;
    if (s.conta && o.a !== undefined && o.a !== s.conta) continue;
    if (s.tipo && o.k !== undefined && o.k !== s.tipo) continue;
    if (typeof s.valor === "number" && Math.abs(v - s.valor) > (s.tolerancia ?? 0.01)) continue;
    if (typeof s.valorMaiorQue === "number" && !(v > s.valorMaiorQue)) continue;
    if (typeof s.valorAte === "number" && !(v <= s.valorAte)) continue;
    if (!r.texto && !r.cat && !s.conta && !s.tipo) continue; // regra vazia não vale
    const e = r.entao;
    if (e.nome) o.n = e.nome;
    if (e.categoria) o[ck] = e.categoria;
    if (e.sub) o.sc = e.sub;
    if (e.tipo && o.k !== undefined) o.k = e.tipo;
    if (typeof e.fator === "number" && typeof o.v === "number" && o.k === "gasto") { o.v = r2(o.v * e.fator); o.s = true; }
    // não conta: alguém vai reembolsar; sai dos gastos e do valor a pagar da fatura
    if (e.naoConta === true) { o.naoConta = true; if (o.k !== undefined) o.k = "interno"; o[ck] = e.categoria || "Não conta (reembolso)"; }
  }
  return o;
}

// ---------- leitura do Pierre ----------
async function fetchAll(key: string, start: string, end: string) {
  const [accounts, balance, inst, bills, bill, tx] = await Promise.all([
    pierre<Any>(key, "get-accounts"), pierre<Any>(key, "get-balance"), pierre<Any>(key, "get-installments").catch(() => ({ data: {} })),
    pierre<Any>(key, "get-bills").catch(() => ({ data: [] })), pierre<Any>(key, "get-bill").catch(() => ({ data: { accounts: [] } })),
    pierre<Any>(key, `get-transactions?startDate=${start}&endDate=${end}`),
  ]);
  return { accounts, balance, inst, bills, bill, tx };
}

function txRows(raw: Any, cardName: string, bank2: boolean, excl: RegExp | null, soCartao = false) {
  const accs: Any[] = raw.accounts.data ?? [];
  const credit = new Set(accs.filter((a) => a.type === "CREDIT").map((a) => a.id));
  const upd = String(raw.tx.timestamp ?? new Date().toISOString()).slice(0, 10);
  const out: Any[] = [];
  for (const x of [...(raw.tx.data ?? [])].sort((a: Any, b: Any) => a.date.localeCompare(b.date))) {
    const isCard = x.account_type === "CREDIT" || credit.has(x.account_id);
    if (x.date.slice(0, 10) > upd || (soCartao && !isCard)) continue;
    const a = x.amount as number; let cat = x.category as string | null; let k: string; let v: number;
    if (isCard) { k = a > 0 ? "gasto" : "interno"; v = a; cat = k === "interno" ? "Pagamento de cartão de crédito" : cat || "Outros"; }
    else {
      v = -a;
      const debito = /^DEBITO VISA ELECTRON/i.test(String(x.description).trim());
      if (a < 0) { k = ["Transferência mesma titularidade", "Pagamento de cartão de crédito", "Investimentos"].includes(cat ?? "") ? "interno" : "gasto"; cat = cat || (debito ? "Compras no débito" : "Pix enviado"); if (debito && cat === "Transferências") cat = "Compras no débito"; }
      else { k = ["Renda fixa", "Transferência mesma titularidade"].includes(cat ?? "") ? "interno" : "entrada"; cat = cat || "Outras entradas"; }
    }
    if (cat === "Transferência - PIX") cat = "Pix recebido";
    if (cat === "Transferências" && k === "gasto") cat = /^DEBITO VISA ELECTRON/i.test(String(x.description).trim()) ? "Compras no débito" : "Pix enviado";
    if (!isCard && k === "gasto" && cat === "Compras no débito") { const f = CAT_FALLBACK.find(([re]) => re.test(String(x.description))); if (f) cat = f[1]; }
    if (excl && excl.test(x.description) && isCard) { /* compra cancelada: mantém no extrato */ }
    const cc = x.credit_card_data ?? {};
    const desc = String(x.description);
    const row: Any = { id: x.id, iso: cc.purchaseDate || x.date, raw: ws(x.description), in: cc.installmentNumber ? [cc.installmentNumber, cc.totalInstallments] : null,
      d: x.date.slice(0, 10), n: clean(x.description), c: cat, v: r2(v), a: isCard ? cardName : "Conta", k, p: x.status === "PENDING", s: false };
    { const f = CAT_FIX.find(([re]) => re.test(desc)); if (f && row.k === "gasto") row.c = f[1]; }
    if (isCard && fixedWidth(desc)) row.city = title(ws(desc.slice(22, 35))) || undefined;
    if (isCard && k === "gasto" && (!x.category || cat === "Outros")) { const f = CAT_FALLBACK.find(([re]) => re.test(desc)); if (f) row.c = f[1]; }
    if (!isCard && bank2) row.b = 2;
    out.push(row);
  }
  return out;
}

function cardInfo(raw: Any) {
  const gb = raw.bill?.data?.accounts?.[0];
  if (!gb) return null;
  const limit = gb.credit_limit ?? 0, avail = gb.available_credit_limit ?? 0;
  const bills = (raw.bills?.data ?? []).filter((b: Any) => Number(b.totalAmount) > 0).slice(0, 4)
    .map((b: Any) => ({ due: String(b.dueDate).slice(0, 10), close: String(b.billClosingDate).slice(0, 10), tot: Number(b.totalAmount) }));
  const items = (gb.transactions ?? []).map((t: Any) => ({ id: t.id, n: clean(t.description), raw: ws(t.description), v: t.amount, d: String(t.date).slice(0, 10), iso: t.date,
    num: t.installmentNumber ?? null, tot: t.totalInstallments ?? null, kind: t.kind, cat: t.category }));
  return { label: gb.name ?? "", limit, avail, used: gb.used_credit_limit ?? r2(limit - avail), cur: gb.current_bill_amount ?? null,
    due: String(gb.due_date ?? "").slice(0, 10), closeNext: String(gb.closing_date ?? "").slice(0, 10), closingDay: gb.closing_day ?? 28, bills, items, oficial: gb.isOfficialBillAmount === true,
    restante: typeof gb.remaining_amount === "number" ? gb.remaining_amount : null };
}

// O Pierre projeta a parcela da fatura atual a partir da última parcela que ele viu lançada. Se um fechamento
// não chegou no extrato, a projeção fica atrasada (ex.: mostra 3/5 quando a fatura real tem 4/5).
// Corrige contando quantos fechamentos passaram desde a última parcela lançada.
export function corrigirProjecoes(card: Any) {
  if (!card?.closeNext) return card;
  const fech = [...new Set([...(card.bills ?? []).map((b: Any) => b.close), card.closeNext])].filter(Boolean).sort() as string[];
  let removido = 0;
  card.items = (card.items ?? []).filter((t: Any) => {
    if (t.kind !== "projected_installment" || !t.num || !t.tot) return true;
    const ultimo = t.num - 1, base = fech.find((c) => c >= t.d);
    if (!base) return true;
    const passaram = fech.filter((c) => c > base && c <= card.closeNext).length;
    const atual = ultimo + passaram;
    if (atual > t.tot) { removido += t.v; (card.terminadas ??= []).push({ raw: t.raw, tot: t.tot, v: t.v }); return false; } // compra já terminou
    if (atual >= 1) t.num = atual;
    return true;
  });
  if (removido && !card.oficial && typeof card.cur === "number") card.cur = r2(card.cur - removido);
  return card;
}

function installments(raw: Any, closing: number, excl: RegExp | null) {
  const ins: Any[] = [], sched: Record<string, Any[]> = {};
  for (const c of raw.inst?.data?.purchasesByCard ?? []) for (const p of c.purchases ?? []) {
    if ((excl && excl.test(p.description)) || p.amountRemaining <= 0) continue;
    const nxt = (p.installments ?? []).find((i: Any) => !i.isPaid)?.dueDate?.slice(0, 10) ?? null;
    ins.push({ n: clean(p.description), raw: ws(p.description), tot: p.totalAmount, parc: p.installmentValue, pagas: p.installmentsPaid, n_tot: p.totalInstallments, rest: p.amountRemaining, next: nxt });
    for (const x of p.installments ?? []) {
      if (x.isPaid) continue;
      const y = +x.dueDate.slice(0, 4), m = +x.dueDate.slice(5, 7), d = +x.dueDate.slice(8, 10);
      let mm = m + (d > closing ? 2 : 1); const yy = y + Math.floor((mm - 1) / 12); mm = ((mm - 1) % 12) + 1;
      const key = `${yy}-${String(mm).padStart(2, "0")}`;
      (sched[key] ??= []).push({ n: clean(p.description), raw: ws(p.description), v: x.amount, num: x.installmentNumber, tot: x.totalInstallments });
    }
  }
  return { ins, sched, summ: { totalAmountRemaining: r2(ins.reduce((s, i) => s + i.rest, 0)), totalPurchases: ins.length, totalInstallmentsRemaining: ins.reduce((s, i) => s + i.n_tot - i.pagas, 0) } };
}

// O get-installments do Pierre às vezes fica 1 parcela atrasado. A fatura atual (get-bill) e o extrato
// mostram a parcela que realmente está sendo cobrada; usamos isso para corrigir pagas, restante e o calendário.
const chave = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
const addMes = (ym: string, n: number) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; return `${y + Math.floor(m / 12)}-${String((m % 12 + 12) % 12 + 1).padStart(2, "0")}`; };
function reconciliar(inst: { ins: Any[]; sched: Record<string, Any[]>; summ: Any }, card: Any, tx: Any[], conta: string) {
  if (!card) return inst;
  const payM: string = card.due ? card.due.slice(0, 7) : "";
  const vistos = [
    ...(card.items ?? []).filter((t: Any) => t.num && t.tot).map((t: Any) => ({ k: chave(t.raw), v: t.v, num: t.num, tot: t.tot })),
    ...tx.filter((t) => t.a === conta && t.in).map((t) => ({ k: chave(t.raw), v: t.v, num: t.in[0], tot: t.in[1] })),
  ];
  const ins: Any[] = [];
  const fim = (card.terminadas ?? []).map((t: Any) => ({ k: chave(t.raw), tot: t.tot, v: t.v }));
  for (const p of inst.ins) {
    if (fim.some((f: Any) => f.k === chave(p.raw) && f.tot === p.n_tot && Math.abs(f.v - p.parc) <= 0.15)) {
      for (const m of Object.keys(inst.sched)) inst.sched[m] = inst.sched[m].filter((x) => !(chave(x.raw) === chave(p.raw) && x.tot === p.n_tot));
      continue; // terminou numa fatura que o Pierre não lançou
    }
    const k = chave(p.raw), cur = Math.max(0, ...vistos.filter((x) => x.k === k && x.tot === p.n_tot && Math.abs(x.v - p.parc) <= 0.15).map((x) => x.num));
    if (cur > p.pagas) {
      p.pagas = cur; p.rest = r2(p.parc * (p.n_tot - cur));
      // refaz o calendário desta compra: parcela cur está na fatura atual (payM); as seguintes, nos meses depois
      for (const m of Object.keys(inst.sched)) inst.sched[m] = inst.sched[m].filter((x) => !(chave(x.raw) === k && x.tot === p.n_tot && Math.abs(x.v - p.parc) <= 0.15));
      if (payM) for (let n = cur + 1; n <= p.n_tot; n++) (inst.sched[addMes(payM, n - cur)] ??= []).push({ n: p.n, raw: p.raw, v: p.parc, num: n, tot: p.n_tot });
      p.next = p.rest > 0 && payM ? `${addMes(payM, 1)}${card.due.slice(7)}` : null;
    }
    if (p.rest > 0.009) ins.push(p);
  }
  for (const m of Object.keys(inst.sched)) if (!inst.sched[m].length) delete inst.sched[m];
  inst.ins = ins;
  inst.summ = { totalAmountRemaining: r2(ins.reduce((s, i) => s + i.rest, 0)), totalPurchases: ins.length, totalInstallmentsRemaining: ins.reduce((s, i) => s + i.n_tot - i.pagas, 0) };
  return inst;
}


// Pagamento adiantado da fatura aberta (feito depois do vencimento da fatura anterior).
// O banco às vezes demora a lançar no cartão; usamos o lançamento da conta e o do cartão, sem contar duas vezes.
function abaterPagamentos(card: Any, contaRaw: Any, cartaoNome: string, tx: Any[]) {
  if (!card || typeof card.cur !== "number") return card;
  const prevDue: string | undefined = card.bills?.[0]?.due;
  if (!prevDue) return card;
  const hoje = new Date().toISOString().slice(0, 10);
  const doCartao = tx.filter((t) => t.a === cartaoNome && t.v < 0 && t.d > prevDue && t.d <= hoje).map((t) => ({ d: t.d, v: -t.v }));
  const daConta = (contaRaw?.tx?.data ?? []).filter((x: Any) => x.account_type !== "CREDIT" && x.amount < 0 && x.category === "Pagamento de cartão de crédito"
    && String(x.date).slice(0, 10) > prevDue && String(x.date).slice(0, 10) <= hoje).map((x: Any) => ({ d: String(x.date).slice(0, 10), v: -x.amount }));
  const pagos = [...doCartao];
  for (const p of daConta) if (!pagos.some((q) => Math.abs(q.v - p.v) < 0.01 && Math.abs(new Date(q.d).getTime() - new Date(p.d).getTime()) <= 4 * 86400000)) pagos.push(p);
  const pago = r2(pagos.reduce((a, p) => a + p.v, 0));
  if (pago <= 0) return card;
  // se o Pierre já descontou (restante menor que a fatura), não desconta de novo
  if (typeof card.restante === "number" && card.restante < card.cur - 0.01) { card.pago = r2(card.cur - card.restante); card.bruto = card.cur; card.cur = card.restante; return card; }
  card.pago = pago; card.bruto = card.cur; card.cur = r2(Math.max(0, card.cur - pago));
  return card;
}

// Cotação do dólar (PTAX venda do Banco Central, último dia útil) para estimar cobranças em dólar que ainda não chegaram.
async function cotacaoDolar(): Promise<number | null> {
  try {
    const f = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${d.getFullYear()}`;
    const fim = new Date(), ini = new Date(Date.now() - 10 * 86400000);
    const url = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial='${f(ini)}'&@dataFinalCotacao='${f(fim)}'&$format=json`;
    const r = await fetch(url, { cache: "no-store" });
    const j = await r.json();
    const v = j?.value?.[j.value.length - 1]?.cotacaoVenda;
    if (typeof v === "number") return v;
  } catch { /* tenta a próxima fonte */ }
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store" });
    const j = await r.json();
    const v = j?.rates?.BRL;
    if (typeof v === "number") return v;
  } catch { /* sem cotação */ }
  return null;
}

// Aporte calculado a partir de uma cobrança no cartão (ex.: (Apple − valor do caixa) ÷ 3).
type AporteCobranca = { nome: string; texto: string; conta?: string; valorMaiorQue?: number; menos?: number; dividirPor?: number; dolares?: number; desde?: string };
async function aportesDeCobranca(cfg: Config, tx: Any[], cards: Any[]) {
  const lista = ((cfg as Any).aportesDeCobranca ?? []) as AporteCobranca[];
  if (!lista.length) return [];
  let usd: number | null | undefined;
  const out: Any[] = [];
  for (const a of lista) {
    let re: RegExp; try { re = new RegExp(a.texto, "i"); } catch { continue; }
    const conta = a.conta ?? "Inter", card = cards.find((c) => c && (conta === "Inter" ? c === cards[1] : c === cards[0]));
    const casa = (o: Any) => re.test(`${o.raw ?? ""} ${o.n ?? ""}`) && Math.abs(o.v) > (a.valorMaiorQue ?? 0) && (!a.desde || String(o.d) >= a.desde);
    const achado = (card?.items ?? []).find(casa) ?? tx.find((t) => t.a === conta && casa(t));
    let base: number | null = achado ? Math.abs(achado.v) : null, estimado = false, iof = 0;
    if (achado) {
      // IOF da compra internacional (3,5%) lançado junto: faz parte do custo e também não conta na fatura
      const dia = (o: Any) => new Date(String(o.d)).getTime();
      const iofItem = [...(card?.items ?? []), ...tx.filter((t) => t.a === conta)].find((o: Any) => /IOF/i.test(`${o.raw ?? ""} ${o.n ?? ""}`) && Math.abs(Math.abs(o.v) - base! * 0.035) <= 0.15 && Math.abs(dia(o) - dia(achado)) <= 4 * 86400000);
      if (iofItem) iof = Math.abs(iofItem.v);
      for (const o of [...(card?.items ?? []), ...tx]) if (iofItem && (o.id === iofItem.id || (o.raw === iofItem.raw && Math.abs(o.v - iofItem.v) < 0.01))) { o.naoConta = true; if (o.k !== undefined) { o.k = "interno"; o.c = "Reembolso Streia"; } }
    }
    if (base === null && a.dolares) {
      // estimativa: dólar oficial + spread do cartão (~5%) e IOF de 3,5%, até a cobrança real chegar
      if (usd === undefined) usd = await cotacaoDolar(); const cot = usd ?? (a as Any).cotacaoReserva ?? 5.7;
      base = r2(a.dolares * cot * 1.05); iof = r2(base * 0.035); estimado = true; usd = usd ?? null; if (!usd) (a as Any)._cot = cot;
    }
    if (base === null) continue;
    const total = r2(base + iof);
    const parte = r2(Math.max(0, total - (a.menos ?? 0)) / (a.dividirPor || 1));
    out.push({ n: a.nome, v: parte, base: total, compra: base, iof, menos: a.menos ?? 0, div: a.dividirPor || 1, estimado, cotacao: estimado ? (usd ?? (a as Any)._cot ?? null) : null, payM: card?.due ? String(card.due).slice(0, 7) : null, inter: conta === "Inter" });
  }
  return out;
}

const bankName = (accs: Any[]) => String(accs.find((a) => a.connectorName)?.connectorName ?? "Banco").replace(/^Banco\s+|\s+(Pessoa Física|PF)$/g, "").trim();
const shortLabel = (lbl: string, bank: string) => lbl.replace(new RegExp(bank.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "").trim() || "Cartão";

// Assinaturas recorrentes no cartão (só quando a pessoa ainda não tem contas fixas).
function detectarAssinaturas(tx: Any[]) {
  const hoje = new Date(), grupos: Record<string, Any[]> = {};
  for (const t of tx) {
    if (t.k !== "gasto" || !["Cartão", "Inter"].includes(t.a) || t.in || t.v <= 0 || /IOF/i.test(t.raw)) continue;
    const ch = t.n.toUpperCase().replace(/\d+/g, "").replace(/[^A-Z ]/g, "").trim().slice(0, 18);
    if (ch) (grupos[ch] ??= []).push(t);
  }
  const faixas: [string, Any[]][] = [];
  for (const [ch, ts] of Object.entries(grupos)) for (const t of [...ts].sort((a, b) => a.v - b.v)) {
    const last = faixas[faixas.length - 1];
    if (last && last[0] === ch && t.v <= last[1][0].v * 1.12) last[1].push(t); else faixas.push([ch, [t]]);
  }
  const out: Any[] = [];
  for (const [ch, ts] of faixas) {
    const meses = new Set(ts.map((t) => t.iso.slice(0, 7)));
    if (meses.size < 3 || ts.length !== meses.size) continue;
    const ms = [...meses].map((m) => +m.slice(0, 4) * 12 + +m.slice(5, 7)).sort((a, b) => a - b);
    if (ms[ms.length - 1] - ms[0] > ms.length) continue;
    const dias = ts.map((t) => +t.iso.slice(8, 10)).sort((a, b) => a - b);
    if (dias[dias.length - 1] - dias[0] > 5 && dias[0] + 31 - dias[dias.length - 1] > 5) continue;
    const vals = ts.map((t) => t.v); if (Math.max(...vals) > Math.min(...vals) * 1.12) continue;
    const nowM = hoje.getFullYear() * 12 + hoje.getMonth() + 1; if (nowM - ms[ms.length - 1] > 1) continue;
    const ref = [...ts].sort((a, b) => a.iso.localeCompare(b.iso)).pop();
    const w = ch.split(" ")[0];
    out.push({ id: `auto-${ch.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20)}-${Math.trunc(ref.v)}`, n: ref.n, v: r2(ref.v), freq: "mensal",
      start: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`, end: null, via: "cartao", card: ref.a === "Inter" ? "inter" : "san",
      day: dias[Math.floor(dias.length / 2)], match: w.length >= 3 ? w : ch, amt: r2(ref.v), auto: true });
  }
  return out.sort((a, b) => b.v - a.v);
}

// Monta o objeto que o app (template) espera, só com as chaves e configurações do usuário.
export async function buildData(keys: { slot: number; key: string }[], cfg: Config) {
  const today = new Date();
  const startD = new Date(today.getFullYear(), today.getMonth() - 4, 1);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const end = iso(new Date(today.getTime() + 86400000));
  const excl = cfg.ignorarParcelas?.length ? new RegExp(cfg.ignorarParcelas.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i") : null;
  const regras = compileRegras(cfg), ajustes = (cfg.ajustes ?? {}) as Record<string, Any>;

  const k1 = keys.find((k) => k.slot === 1), k2 = keys.find((k) => k.slot === 2);
  if (!k1) throw new Error("SEM_CHAVE");
  const [r1, r2raw] = await Promise.all([fetchAll(k1.key, iso(startD), end), k2 ? fetchAll(k2.key, iso(startD), end).catch(() => null) : Promise.resolve(null)]);

  const accs1: Any[] = r1.accounts.data ?? [];
  const bank1 = bankName(accs1);
  let tx = txRows(r1, "Cartão", false, excl);
  // Obs.: a "correção" das parcelas projetadas foi desligada: o banco confirmou que a projeção do Pierre estava certa.
  const card = accs1.some((a) => a.type === "CREDIT") ? cardInfo(r1) : null;
  const i1 = reconciliar(installments(r1, Number(card?.closingDay ?? 28), excl), card, tx, "Cartão");
  if (card) Object.assign(card, { sched: i1.sched, payM: card.due.slice(0, 7), label: shortLabel(card.label, bank1) });

  let inter: Any = null, bank2: string | null = null, saldo2 = 0;
  if (r2raw) {
    const accs2: Any[] = r2raw.accounts.data ?? [];
    bank2 = bankName(accs2);
    const so = cfg.banco2SoCartao === true; // usar do 2º banco só o cartão
    tx = [...tx, ...txRows(r2raw, "Inter", true, excl, so)].sort((a, b) => a.d.localeCompare(b.d));
    saldo2 = so ? 0 : r2raw.balance?.data?.total_balance ?? 0;
    if (accs2.some((a) => a.type === "CREDIT")) {
      const c2 = cardInfo(r2raw);
      if (c2) {
        const i2 = reconciliar(installments(r2raw, Number(c2.closingDay ?? 28), excl), c2, tx, "Inter");
        inter = { ...c2, label: shortLabel(c2.label, bank2), bank: bank2, color: "#FF7A00", inst: i2.ins, instRest: i2.summ.totalAmountRemaining, sched: i2.sched, payM: c2.due.slice(0, 7) };
      }
    }
  }

  // regras do usuário em tudo: extrato, itens da fatura, parcelas e compromissos
  tx.forEach((t) => aplicar(t, regras, ajustes));
  for (const c of [card, inter]) if (c) {
    const contaCartao = c === inter ? "Inter" : "Cartão";
    c.items.forEach((t: Any) => { t.a = contaCartao; aplicar(t, regras, ajustes); });
    Object.values(c.sched as Record<string, Any[]>).forEach((l) => l.forEach((t) => { t.n = aplicar({ ...t, cat: "" }, regras, ajustes).n; }));
  }
  i1.ins.forEach((t) => { t.n = aplicar({ ...t, cat: "" }, regras, ajustes).n; });
  inter?.inst?.forEach((t: Any) => { t.n = aplicar({ ...t, cat: "" }, regras, ajustes).n; });

  // Pix que uma regra marcou como pagamento de fatura do 2º banco só é interno se o dinheiro entrou lá (mesmo valor, até 2 dias).
  if (r2raw) {
    const entradas2 = (r2raw.tx?.data ?? []).filter((x: Any) => x.account_type !== "CREDIT" && x.amount > 0).map((x: Any) => ({ d: String(x.date).slice(0, 10), v: x.amount }));
    const desde2 = entradas2.length ? entradas2.map((e: Any) => e.d).sort()[0] : null;
    if (desde2) for (const t of tx) {
      if (t.a !== "Conta" || t.b === 2 || t.k !== "interno" || !/fatura/i.test(String(t.c)) || t.d < desde2) continue;
      const ok = entradas2.some((e: Any) => Math.abs(e.v - t.v) < 0.01 && Math.abs(new Date(e.d).getTime() - new Date(t.d).getTime()) <= 2 * 86400000);
      if (!ok) { t.k = "gasto"; t.c = "Pix enviado"; t.nota = "Não chegou na conta do 2º banco, então não é pagamento de fatura"; }
    }
  }
  let accts = (cfg.contasFixas ?? []) as Any[];
  if (!accts.length && cfg.assinaturasAuto !== false) accts = detectarAssinaturas(tx);

  // Pagamento adiantado de fatura: por padrão NÃO é descontado (há quem pague antes só para liberar limite).
  // O Pierre já desconta sozinho no valor da fatura atual; aqui devolvemos o valor cheio (soma das compras e parcelas).
  for (const [c, raw, nome] of [[card, r1, "Cartão"], [inter, r2raw, "Inter"]] as [Any, Any, string][]) {
    if (!c || c.oficial || typeof c.cur !== "number") continue;
    const cheio = r2((c.items ?? []).reduce((a: number, t: Any) => a + (t.v ?? 0), 0));
    const jaDescontado = r2(Math.max(0, cheio - c.cur)); // o Pierre já desconta pagamentos lançados no cartão
    c.cur = cheio;
    if (cfg.descontarPagamentoAdiantado !== false) { // padrão: valor real (desconta o que já foi pago)
      c.restante = null; abaterPagamentos(c, raw, nome, tx); // soma pagamentos do cartão + da conta (sem contar duas vezes)
      if (!c.pago && jaDescontado > 0) { c.pago = jaDescontado; c.bruto = cheio; c.cur = r2(cheio - jaDescontado); }
    }
  }
  const aportesCob = await aportesDeCobranca(cfg, tx, [card, inter]);
  const saldo1 = r1.balance?.data?.total_balance ?? 0;
  return {
    bank1: { name: bank1 }, bank2: bank2 && !cfg.banco2SoCartao ? { name: bank2 } : null, accts, plan: cfg.planejamento ?? {}, planned: cfg.aportes ?? [], otherBills: [], manualInst: [],
    inter, card, updated: r1.tx.timestamp ?? new Date().toISOString(), saldo: r2(saldo1 + saldo2), saldo1, saldo2,
    fatura: card?.cur ?? 0, tx, inst: i1.ins, instSum: i1.summ, desc: cfg.descricoes ?? {}, aportesCob,
  };
}
