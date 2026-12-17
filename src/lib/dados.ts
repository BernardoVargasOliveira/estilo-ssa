import type { SupabaseClient } from "@supabase/supabase-js";
import type { Foto } from "./tipos";

// Primeira foto (capa) de cada perfil.
export async function capas(supabase: SupabaseClient, ids: string[]) {
  const mapa = new Map<string, string>();
  if (!ids.length) return mapa;
  const { data } = await supabase.from("fotos").select("*").in("profile_id", ids).order("criado_em").returns<Foto[]>();
  for (const f of data ?? []) if (!mapa.has(f.profile_id)) mapa.set(f.profile_id, f.caminho);
  return mapa;
}
