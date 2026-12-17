"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { EstadoConexao, Motivo } from "@/lib/social";

type R<T = object> = { erro?: string } & Partial<T>;

async function rpc<T>(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erro: "Entre na sua conta para continuar." } as const;
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { erro: error.message } as const;
  return { data: data as T } as const;
}

export async function curtir(fotoId: string): Promise<R<{ curti: boolean; total: number }>> {
  const r = await rpc<{ curti: boolean; total: number }[]>("curtir_foto", { p_foto: fotoId });
  if ("erro" in r) return { erro: r.erro };
  return r.data[0];
}

export async function seguir(perfilId: string): Promise<R<{ sigo: boolean }>> {
  const r = await rpc<boolean>("seguir", { p_profile: perfilId });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/conversas");
  return { sigo: r.data };
}

export async function pedirConversa(perfilId: string): Promise<R<{ estado: EstadoConexao }>> {
  const r = await rpc<string>("pedir_conexao", { p_para: perfilId });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/conversas");
  return { estado: r.data as EstadoConexao };
}

export async function responderPedido(conexaoId: string, aceitar: boolean): Promise<R> {
  const r = await rpc("responder_conexao", { p_conexao: conexaoId, p_aceitar: aceitar });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/conversas");
  revalidatePath("/", "layout");
  return {};
}

export async function bloquear(userId: string): Promise<R> {
  const r = await rpc("bloquear", { p_user: userId });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/", "layout");
  return {};
}

export async function desbloquear(userId: string): Promise<R> {
  const r = await rpc("desbloquear", { p_user: userId });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/", "layout");
  return {};
}

export async function denunciar(dados: {
  denunciado: string;
  motivo: Motivo;
  detalhe: string;
  conexao?: string;
  proposta?: string;
  bloquearTambem: boolean;
}): Promise<R> {
  const r = dados.proposta
    ? await rpc("denunciar_proposta", { p_proposta: dados.proposta, p_motivo: dados.motivo, p_detalhe: dados.detalhe })
    : await rpc("denunciar", {
        p_denunciado: dados.denunciado,
        p_motivo: dados.motivo,
        p_detalhe: dados.detalhe,
        p_conexao: dados.conexao ?? null,
      });
  if ("erro" in r) return { erro: r.erro };
  if (dados.bloquearTambem) return bloquear(dados.denunciado);
  return {};
}
