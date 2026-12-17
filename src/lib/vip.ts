import type { SupabaseClient } from "@supabase/supabase-js";

// dias = 0 quer dizer vitalício
export const PLANOS = {
  mensal: { id: "vip-30", nome: "30 dias", preco: 14.9, texto: "R$ 14,90", dias: 30 },
  vitalicio: { id: "vip-vitalicio", nome: "Vitalício", preco: 99.9, texto: "R$ 99,90", dias: 0 },
} as const;
export type ChavePlano = keyof typeof PLANOS;

// Descobre o plano pelo valor que o Mercado Pago confirmou (nunca pelo que veio do navegador)
export function planoPeloValor(valor: number) {
  if (valor + 0.001 >= PLANOS.vitalicio.preco) return PLANOS.vitalicio;
  if (valor + 0.001 >= PLANOS.mensal.preco) return PLANOS.mensal;
  return null;
}

// Quantos perfis do ranking quem não é VIP vê
export const TOP_GRATIS = 3;
// Votos por dia no plano grátis (também é quantos votos de cada pessoa contam para o ranking oficial)
export const VOTOS_GRATIS = 30;

export async function meuVip(supabase: SupabaseClient, logado: boolean) {
  if (!logado) return { ativo: false, vitalicio: false, ate: null as Date | null };
  const { data } = await supabase.rpc("meu_vip");
  if (data === "infinity") return { ativo: true, vitalicio: true, ate: null };
  const ate = data ? new Date(data as string) : null;
  return { ativo: !!ate && ate > new Date(), vitalicio: false, ate };
}

export function dataBR(d: Date) {
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function validadeVip(v: { vitalicio: boolean; ate: Date | null }) {
  return v.vitalicio ? "vitalício" : v.ate ? `até ${dataBR(v.ate)}` : "";
}
