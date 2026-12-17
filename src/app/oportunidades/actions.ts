"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function candidatar(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("candidatar", { p_oportunidade: String(formData.get("id")) });
  if (error) redirect(`/oportunidades?erro=${encodeURIComponent(error.message)}`);
  revalidatePath("/oportunidades");
}

export async function criarOportunidade(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("criar_oportunidade", {
    p_titulo: String(formData.get("titulo") ?? ""),
    p_marca: String(formData.get("marca") ?? ""),
    p_descricao: String(formData.get("descricao") ?? ""),
    p_bairro: String(formData.get("bairro") ?? ""),
  });
  if (error) redirect(`/admin?s=oportunidades&erro=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin");
}

export async function encerrarOportunidade(formData: FormData) {
  const supabase = await createClient();
  await supabase.rpc("encerrar_oportunidade", { p_id: String(formData.get("id")) });
  revalidatePath("/admin");
}
