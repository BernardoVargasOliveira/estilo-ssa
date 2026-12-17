import { createAdminClient } from "@/lib/supabase/admin";
import { buscarCobranca, clienteExistente, criarCliente, criarCobranca, statusInterno } from "@/lib/asaas";
import { PLANOS, planoPeloValor, type ChavePlano } from "@/lib/vip";
import { TIPOS_PARCEIRO, type TipoParceiro } from "@/lib/marcas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Cliente do Asaas do usuário; cria se ainda não existe (aí o CPF é obrigatório)
export async function garantirCliente(user: { id: string; email?: string }, nome: string, cpf?: string) {
  const existente = await clienteExistente(user.id);
  if (existente) return existente;
  if (!cpf) throw new Error("CPF_NECESSARIO");
  return criarCliente(user.id, nome, cpf.replace(/\D/g, ""), user.email);
}

// Cria a cobrança do VIP e devolve o link da página de pagamento do Asaas.
// A cobrança já fica registrada como pendente para a volta do pagamento achar.
export async function criarCobrancaVip(user: { id: string; email?: string }, nome: string, cpf: string | undefined, site: string, chave: ChavePlano) {
  const plano = PLANOS[chave];
  const cliente = await garantirCliente(user, nome, cpf);
  const c = await criarCobranca({
    cliente,
    valor: plano.preco,
    descricao: `Estilo SSA VIP (${plano.nome})`,
    referencia: `vip:${user.id}`,
    volta: `${site}/vip?voltou=1`,
  });
  await registrar(c.id, user.id, c.value, c.billingType, "pending", plano.dias);
  return c.invoiceUrl;
}

// Taxa única de cadastro de marca ou promoter. A cobrança já fica registrada como pendente.
export async function criarCobrancaParceiro(user: { id: string; email?: string }, nome: string, cpf: string | undefined, site: string, tipo: TipoParceiro) {
  const t = TIPOS_PARCEIRO[tipo];
  const cliente = await garantirCliente(user, nome, cpf);
  const c = await criarCobranca({
    cliente,
    valor: t.taxa,
    descricao: `Estilo SSA cadastro de parceiro (${t.nome})`,
    referencia: `parceiro:${user.id}`,
    volta: `${site}/marcas?voltou=1`,
  });
  await registrarParceiro(c.id, user.id, c.value, c.billingType, "pending");
  return c.invoiceUrl;
}

async function registrarParceiro(id: string, user: string, valor: number, metodo: string | null, status: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("registrar_pagamento_parceiro", {
    p_pagamento: id,
    p_user: user,
    p_valor: valor,
    p_metodo: metodo,
    p_status: status,
  });
  if (error) throw new Error(error.message);
  return data as string | null;
}

async function registrar(id: string, user: string, valor: number, metodo: string | null, status: string, dias: number) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("registrar_pagamento_vip", {
    p_pagamento: id,
    p_user: user,
    p_valor: valor,
    p_metodo: metodo,
    p_status: status,
    p_dias: dias,
  });
  if (error) throw new Error(error.message);
  return data as string | null;
}

// Confere a cobrança direto no Asaas e libera (ou cancela) o que ela paga.
// Nunca confia no que veio do navegador ou do corpo do aviso: só no que o Asaas responde com a nossa chave.
export async function confirmarPagamento(id: string) {
  if (!/^pay_[A-Za-z0-9]{1,40}$/.test(id)) return { ok: false, motivo: "id inválido" } as const;
  const c = await buscarCobranca(id);
  const ref = c.externalReference ?? "";
  const status = statusInterno(c.status);

  if (ref.startsWith("vip:")) {
    const user = ref.slice(4);
    const plano = planoPeloValor(c.value);
    if (!UUID.test(user) || !plano) return { ok: false, motivo: "cobrança inválida" } as const;
    const ate = await registrar(c.id, user, c.value, c.billingType, status, plano.dias);
    return { ok: true, tipo: "vip", status, user, ate } as const;
  }

  if (ref.startsWith("parceiro:")) {
    const user = ref.slice("parceiro:".length);
    if (!UUID.test(user)) return { ok: false, motivo: "cobrança inválida" } as const;
    await registrarParceiro(c.id, user, c.value, c.billingType, status);
    return { ok: true, tipo: "parceiro", status, user, ate: null } as const;
  }

  return { ok: false, motivo: "referência desconhecida" } as const;
}

// Na volta do Asaas: confere as cobranças pendentes do próprio usuário
export async function conferirPendentes(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("pagamentos")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "pending")
    .gt("criado_em", new Date(Date.now() - 3 * 86400000).toISOString())
    .order("criado_em", { ascending: false })
    .limit(3);
  const resultados = [];
  for (const p of data ?? []) resultados.push(await confirmarPagamento(p.id));
  return resultados;
}
