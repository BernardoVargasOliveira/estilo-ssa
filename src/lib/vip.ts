import type { SupabaseClient } from "@supabase/supabase-js";

export const VIP_PRECO = 14.9;
export const VIP_DIAS = 30;
export const VIP_PRECO_TEXTO = "R$ 14,90";
// Quantos perfis do ranking quem não é VIP vê
export const TOP_GRATIS = 10;

export async function meuVip(supabase: SupabaseClient, logado: boolean) {
  if (!logado) return { ativo: false, ate: null as Date | null };
  const { data } = await supabase.rpc("meu_vip");
  const ate = data ? new Date(data as string) : null;
  return { ativo: !!ate && ate > new Date(), ate };
}

export function dataBR(d: Date) {
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", year: "numeric" });
}
