"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function votar(vencedor: string, perdedor: string): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("votar", { p_vencedor: vencedor, p_perdedor: perdedor });
  if (error) return { erro: error.message };
  revalidatePath("/ranking");
  return {};
}
