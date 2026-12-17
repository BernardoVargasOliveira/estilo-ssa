// Cliente da API do Asaas (só roda no servidor). Docs: https://docs.asaas.com
const API = process.env.ASAAS_API_URL ?? "https://api.asaas.com/v3";

function chave() {
  const k = process.env.ASAAS_API_KEY;
  if (!k) throw new Error("Falta a variável ASAAS_API_KEY no Netlify");
  return k;
}

async function chamar<T>(caminho: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${caminho}`, {
    ...init,
    headers: { access_token: chave(), "User-Agent": "estilo-ssa", "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!r.ok) {
    const corpo = await r.text();
    const msg = (() => {
      try {
        return (JSON.parse(corpo).errors as { description: string }[]).map((e) => e.description).join(" ");
      } catch {
        return corpo.slice(0, 300);
      }
    })();
    throw new ErroAsaas(r.status, msg);
  }
  return (await r.json()) as T;
}

export class ErroAsaas extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

// Cliente no Asaas ligado ao usuário do app (externalReference = id do usuário)
export async function clienteExistente(userId: string) {
  const r = await chamar<{ data: { id: string }[] }>(`/customers?externalReference=${encodeURIComponent(userId)}&limit=1`);
  return r.data[0]?.id ?? null;
}

export async function criarCliente(userId: string, nome: string, cpf: string, email?: string) {
  const c = await chamar<{ id: string }>("/customers", {
    method: "POST",
    body: JSON.stringify({ name: nome, cpfCnpj: cpf, email, externalReference: userId, notificationDisabled: true }),
  });
  return c.id;
}

export type CobrancaAsaas = {
  id: string;
  status: string;
  value: number;
  externalReference: string | null;
  billingType: string;
  invoiceUrl: string;
};

// Cobrança em que a própria pessoa escolhe Pix ou cartão na página do Asaas
export async function criarCobranca(dados: { cliente: string; valor: number; descricao: string; referencia: string; volta?: string }) {
  const vence = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const corpo = {
    customer: dados.cliente,
    billingType: "UNDEFINED",
    value: dados.valor,
    dueDate: vence,
    description: dados.descricao,
    externalReference: dados.referencia,
    ...(dados.volta ? { callback: { successUrl: dados.volta, autoRedirect: true } } : {}),
  };
  try {
    return await chamar<CobrancaAsaas>("/payments", { method: "POST", body: JSON.stringify(corpo) });
  } catch (e) {
    // O Asaas só redireciona de volta para domínios cadastrados na conta; sem isso, cria sem o redirecionamento.
    if (dados.volta && e instanceof ErroAsaas && e.status === 400 && /callback|successUrl|dom[ií]nio|site/i.test(e.message)) {
      const { callback: _ignorado, ...semVolta } = corpo as typeof corpo & { callback?: unknown };
      void _ignorado;
      return await chamar<CobrancaAsaas>("/payments", { method: "POST", body: JSON.stringify(semVolta) });
    }
    throw e;
  }
}

export async function buscarCobranca(id: string) {
  return chamar<CobrancaAsaas>(`/payments/${encodeURIComponent(id)}`);
}

// Traduz o status do Asaas para o vocabulário do banco (approved, pending, refunded, charged_back, cancelled)
export function statusInterno(s: string) {
  if (s === "RECEIVED" || s === "CONFIRMED" || s === "RECEIVED_IN_CASH") return "approved";
  if (s === "REFUNDED") return "refunded";
  if (s.startsWith("CHARGEBACK") || s === "AWAITING_CHARGEBACK_REVERSAL") return "charged_back";
  if (s === "DELETED") return "cancelled";
  return "pending";
}

export function cpfValido(cpf: string) {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dig = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dig(9) === Number(d[9]) && dig(10) === Number(d[10]);
}
