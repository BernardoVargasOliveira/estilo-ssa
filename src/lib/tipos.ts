export type Perfil = {
  id: string;
  nome: string;
  instagram: string;
  categoria: "mulher" | "homem";
  bairro: string;
  bio: string | null;
  status: "pendente" | "aprovado" | "rejeitado" | "suspenso";
  rating: number;
  vitorias: number;
  derrotas: number;
  aceita_pedidos?: boolean;
  popularidade?: number;
};

export type Foto = { id: string; profile_id: string; caminho: string };
