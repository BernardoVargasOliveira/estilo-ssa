import { createAdminClient } from "@/lib/supabase/admin";
import { PLANOS, planoPeloValor, type ChavePlano } from "@/lib/vip";
import { TIPOS_PARCEIRO, type TipoParceiro } from "@/lib/marcas";

const API = process.env.MERCADO_PAGO_API ?? "https://api.mercadopago.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function token() {
  const t = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!t) throw new Error("Falta a variável MERCADO_PAGO_ACCESS_TOKEN no Netlify");
  return t;
}

async function chamar<T>(caminho: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Mercado Pago respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return (await r.json()) as T;
}

// Cria a tela de pagamento do Mercado Pago (Pix ou cartão) e devolve o link para onde mandar a pessoa.
export async function criarCheckoutVip(userId: string, email: string | undefined, site: string, chave: ChavePlano) {
  const plano = PLANOS[chave];
  const pref = await chamar<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    headers: { "X-Idempotency-Key": `${userId}-${Date.now()}` },
    body: JSON.stringify({
      items: [{ id: plano.id, title: `Estilo SSA VIP (${plano.nome})`, quantity: 1, unit_price: plano.preco, currency_id: "BRL" }],
      payer: email ? { email } : undefined,
      external_reference: userId,
      back_urls: { success: `${site}/vip`, failure: `${site}/vip`, pending: `${site}/vip` },
      auto_return: "approved",
      notification_url: `${site}/api/mercadopago`,
      statement_descriptor: "ESTILOSSA",
      payment_methods: { excluded_payment_types: [{ id: "ticket" }], installments: 1 },
    }),
  });
  return pref.init_point;
}

// Taxa de cadastro de marca ou promoter (paga uma vez). external_reference "parceiro:<id>" separa do VIP.
export async function criarCheckoutParceiro(userId: string, email: string | undefined, site: string, tipo: TipoParceiro) {
  const t = TIPOS_PARCEIRO[tipo];
  const pref = await chamar<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    headers: { "X-Idempotency-Key": `parceiro-${userId}-${Date.now()}` },
    body: JSON.stringify({
      items: [{ id: `cadastro-${tipo}`, title: `Estilo SSA cadastro de parceiro (${t.nome})`, quantity: 1, unit_price: t.taxa, currency_id: "BRL" }],
      payer: email ? { email } : undefined,
      external_reference: `parceiro:${userId}`,
      back_urls: { success: `${site}/marcas`, failure: `${site}/marcas`, pending: `${site}/marcas` },
      auto_return: "approved",
      notification_url: `${site}/api/mercadopago`,
      statement_descriptor: "ESTILOSSA",
      payment_methods: { excluded_payment_types: [{ id: "ticket" }], installments: 1 },
    }),
  });
  return pref.init_point;
}

type Pagamento = {
  id: number;
  status: string;
  transaction_amount: number;
  currency_id: string;
  external_reference: string | null;
  payment_type_id?: string;
};

// Confere o pagamento direto no Mercado Pago e libera (ou cancela) o VIP.
// Nunca confia no que veio do navegador: só no que o Mercado Pago responde com a nossa chave.
export async function confirmarPagamento(id: string) {
  if (!/^\d{1,20}$/.test(id)) return { ok: false, motivo: "id inválido" } as const;
  const p = await chamar<Pagamento>(`/v1/payments/${id}`);
  const ref = p.external_reference ?? "";

  if (ref.startsWith("parceiro:")) {
    const parceiro = ref.slice("parceiro:".length);
    if (!UUID.test(parceiro) || p.currency_id !== "BRL") return { ok: false, motivo: "pagamento inválido" } as const;
    const admin = createAdminClient();
    const { error } = await admin.rpc("registrar_pagamento_parceiro", {
      p_pagamento: String(p.id),
      p_user: parceiro,
      p_valor: p.transaction_amount,
      p_metodo: p.payment_type_id ?? null,
      p_status: p.status,
    });
    if (error) throw new Error(error.message);
    return { ok: true, status: p.status, user: parceiro, ate: null, parceiro: true } as const;
  }

  const user = ref;
  if (!UUID.test(user)) return { ok: false, motivo: "pagamento sem usuário" } as const;
  const plano = planoPeloValor(p.transaction_amount);
  if (p.currency_id !== "BRL" || !plano) return { ok: false, motivo: "valor diferente" } as const;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("registrar_pagamento_vip", {
    p_pagamento: String(p.id),
    p_user: user,
    p_valor: p.transaction_amount,
    p_metodo: p.payment_type_id ?? null,
    p_status: p.status,
    p_dias: plano.dias,
  });
  if (error) throw new Error(error.message);
  return { ok: true, status: p.status, user, ate: data as string | null } as const;
}
