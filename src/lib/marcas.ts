// Área de marcas e promoters: tipos, taxas de cadastro e textos.

export const TIPOS_PARCEIRO = {
  marca: { nome: "Marca ou loja", taxa: 39.9, texto: "R$ 39,90" },
  agencia: { nome: "Agência", taxa: 39.9, texto: "R$ 39,90" },
  promoter: { nome: "Promoter", taxa: 9.9, texto: "R$ 9,90" },
  evento: { nome: "Evento ou festa", taxa: 9.9, texto: "R$ 9,90" },
} as const;
export type TipoParceiro = keyof typeof TIPOS_PARCEIRO;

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
