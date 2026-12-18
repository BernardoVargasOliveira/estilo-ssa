// Área de marcas e promoters: tipos, taxas de cadastro e textos.

export const TIPOS_PARCEIRO = {
  marca: { nome: "Marca ou loja", taxa: 39.9, texto: "R$ 39,90" },
  agencia: { nome: "Agência", taxa: 39.9, texto: "R$ 39,90" },
  promoter: { nome: "Promoter", taxa: 9.9, texto: "R$ 9,90" },
  evento: { nome: "Evento ou festa", taxa: 9.9, texto: "R$ 9,90" },
} as const;
export type TipoParceiro = keyof typeof TIPOS_PARCEIRO;

// Planos mensais dos parceiros (cada pagamento soma 30 dias)
export const PLANOS_PARCEIRO = {
  basico: { nome: "Básico", preco: 0, texto: "Incluído no cadastro", para: ["marca", "agencia", "promoter", "evento"], beneficios: ["Catálogo de perfis VIP", "10 propostas por mês", "2 vagas abertas"] },
  promoter_pro: { nome: "Promoter Pro", preco: 29.9, texto: "R$ 29,90/mês", para: ["promoter", "evento"], beneficios: ["Propostas sem limite", "5 vagas abertas", "Suas vagas em destaque"] },
  marca_pro: { nome: "Marca Pro", preco: 79.9, texto: "R$ 79,90/mês", para: ["marca", "agencia"], beneficios: ["Propostas sem limite", "10 vagas abertas", "Suas vagas no topo", "Selo “Marca parceira”"] },
  marca_destaque: { nome: "Marca Destaque", preco: 199.9, texto: "R$ 199,90/mês", para: ["marca", "agencia"], beneficios: ["Tudo do Marca Pro", "Sua marca no ranking: “oferecido por”"] },
} as const;
export type PlanoParceiro = keyof typeof PLANOS_PARCEIRO;

export type UsoPlano = {
  plano: PlanoParceiro;
  plano_ate: string | null;
  propostas_mes: number;
  limite_propostas: number | null;
  vagas_abertas: number;
  limite_vagas: number;
};

export async function meuPlano(supabase: import("@supabase/supabase-js").SupabaseClient) {
  const { data } = await supabase.rpc("meu_plano_parceiro");
  return ((data as UsoPlano[] | null) ?? [])[0] ?? null;
}

export const NICHOS = {
  moda: "Moda",
  beleza: "Beleza",
  fitness: "Fitness",
  lifestyle: "Lifestyle",
  festa: "Festa e noite",
  gastronomia: "Gastronomia",
  praia: "Praia",
  humor: "Humor",
  musica: "Música",
  outro: "Outro",
} as const;
export type Nicho = keyof typeof NICHOS;

export const PRECOS = [
  ["preco_story", "Story"],
  ["preco_reels", "Post ou reels"],
  ["preco_evento", "Presença em evento"],
  ["preco_pacote", "Pacote (combo)"],
] as const;

export type Parceiro = {
  user_id: string;
  nome: string;
  instagram: string;
  tipo: TipoParceiro;
  whatsapp: string;
  sobre: string | null;
  status: "pendente" | "aprovado" | "rejeitado" | "suspenso";
  pago_em: string | null;
  pago_valor?: number | string | null;
};

export type MidiaKit = {
  seguidores: number;
  seguidores_conferido: boolean;
  nichos: Nicho[];
  preco_story: number | null;
  preco_reels: number | null;
  preco_evento: number | null;
  preco_pacote: number | null;
  aceita_permuta: boolean;
  disponivel: boolean;
  visivel?: boolean;
  sobre: string | null;
  proposta_aberta?: "pendente" | "aceita" | null;
};

export type ItemCatalogo = MidiaKit & {
  id: string;
  nome: string;
  instagram: string;
  bairro: string;
  categoria: "mulher" | "homem";
  capa: string | null;
  posicao: number;
};

export type Proposta = {
  id: string;
  lado: "recebida" | "enviada";
  status: "pendente" | "aceita" | "recusada" | "encerrada";
  titulo: string;
  mensagem: string;
  valor: number | null;
  criado_em: string;
  outro_id: string;
  outro_nome: string;
  outro_instagram: string;
  outro_tipo: TipoParceiro | null;
  capa: string | null;
  ativa: boolean;
  ultima_texto: string | null;
  ultima_em: string;
  nao_lidas: number;
};

export function reais(v: number | null | undefined) {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export function seguidoresBR(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (n >= 1_000) return `${(n / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return String(n);
}

// "R$ 1.200" -> 1200; vazio -> null
export function lerValor(v: FormDataEntryValue | null) {
  const s = String(v ?? "").replace(/[^0-9]/g, "");
  return s ? Math.min(Number(s), 1_000_000) : null;
}

export async function meuParceiro(supabase: import("@supabase/supabase-js").SupabaseClient) {
  const { data } = await supabase.rpc("meu_parceiro");
  return ((data as Parceiro[] | null) ?? [])[0] ?? null;
}

// CNPJ (marcas e agências podem pagar como empresa)
export function cnpjValido(cnpj: string) {
  const d = cnpj.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dig = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((t, p, i) => t + Number(d[i]) * p, 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dig(12) === Number(d[12]) && dig(13) === Number(d[13]);
}
