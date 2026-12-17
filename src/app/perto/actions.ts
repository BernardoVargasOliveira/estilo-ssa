"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type R = { erro?: string; ate?: string };

// Recebe a posição arredondada (~100 m). O banco arredonda de novo e nunca a devolve.
export async function ligarLocalizacao(lat: number, lng: number, horas: number): Promise<R> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erro: "Entre na sua conta para continuar." };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { erro: "Não recebemos sua localização." };
  const { data, error } = await supabase.rpc("ligar_localizacao", {
    p_lat: Math.round(lat * 1000) / 1000,
    p_lng: Math.round(lng * 1000) / 1000,
    p_horas: horas,
  });
  if (error) return { erro: error.message };
  revalidatePath("/perto");
  return { ate: data as string };
}

export async function desligarLocalizacao(): Promise<R> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("desligar_localizacao");
  if (error) return { erro: error.message };
  revalidatePath("/perto");
  return {};
}
