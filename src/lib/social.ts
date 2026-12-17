// Tipos e textos da parte social (curtidas, seguir, conversas, denúncias).

export type EstadoConexao = null | "enviado" | "recebido" | "aceita" | "fechado" | "bloqueei";

export type Social = {
  seguidores: number;
  sigo: boolean;
  conexao: EstadoConexao;
  conexao_id: string | null;
  eu_aprovado: boolean;
};

export type Conversa = {
  id: string;
  tipo: "conversa" | "recebido" | "enviado";
  outro_id: string;
  nome: string;
  instagram: string;
  capa: string | null;
  outro_ativo: boolean;
  ultima_texto: string | null;
  ultima_em: string;
  ultima_minha: boolean | null;
  nao_lidas: number;
};

export type Mensagem = { id: number; conexao_id: string; autor_id: string; texto: string; criado_em: string };

export const MOTIVOS = {
  assedio: "Assédio ou mensagens ofensivas",
  falso: "Perfil falso ou fotos de outra pessoa",
  menor: "Parece ter menos de 18 anos",
  conteudo: "Fotos ou conteúdo impróprio",
  spam: "Spam ou golpe",
  outro: "Outro motivo",
} as const;

export type Motivo = keyof typeof MOTIVOS;

export function quando(iso: string) {
  const d = new Date(iso);
  const hoje = new Date();
  const mesmoDia = d.toDateString() === hoje.toDateString();
  return d.toLocaleString("pt-BR", {
    timeZone: "America/Bahia",
    ...(mesmoDia ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit" }),
  });
}
