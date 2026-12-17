"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BAIRROS, BUCKET_FOTOS } from "@/lib/constantes";

export type Estado = { erro?: string; ok?: boolean };

export async function salvarPerfil(_: Estado, formData: FormData): Promise<Estado> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/perfil");

  const nome = String(formData.get("nome") ?? "").trim();
  const instagram = String(formData.get("instagram") ?? "").trim().replace(/^@/, "").toLowerCase();
  const categoria = String(formData.get("categoria") ?? "");
  const bairro = String(formData.get("bairro") ?? "");
  const bio = String(formData.get("bio") ?? "").trim() || null;

  if (!/^[a-z0-9._]{1,30}$/.test(instagram)) return { erro: "Instagram inválido." };
  if (!["mulher", "homem"].includes(categoria)) return { erro: "Escolha uma categoria." };
  if (!(BAIRROS as readonly string[]).includes(bairro)) return { erro: "Escolha um bairro." };

  const { data: existente } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();

  if (existente) {
    const { error } = await supabase.from("profiles").update({ nome, instagram, categoria, bairro, bio }).eq("id", user.id);
    if (error) return { erro: traduz(error.message) };
  } else {
    const nascimento = String(formData.get("nascimento") ?? "");
    if (formData.get("termos") !== "on") return { erro: "Você precisa aceitar os termos." };
    if (formData.get("maior") !== "on") return { erro: "Confirme que tem 18 anos ou mais." };
    const { error } = await supabase
      .from("profiles")
      .insert({ id: user.id, nome, instagram, categoria, bairro, bio, nascimento });
    if (error) return { erro: traduz(error.message) };
  }
  revalidatePath("/perfil");
  return { ok: true };
}

export async function mudarPedidos(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/perfil");
  await supabase.from("profiles").update({ aceita_pedidos: formData.get("aceita") === "1" }).eq("id", user.id);
  revalidatePath("/perfil");
}

export async function registrarFoto(caminho: string): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !caminho.startsWith(`${user.id}/`)) return { erro: "Entre de novo para enviar fotos." };
  const { error } = await supabase.from("fotos").insert({ profile_id: user.id, caminho });
  if (error) {
    await supabase.storage.from(BUCKET_FOTOS).remove([caminho]);
    return { erro: `Não foi possível salvar a foto: ${error.message}` };
  }
  revalidatePath("/perfil");
  return {};
}

export async function apagarFoto(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const { data: foto } = await supabase.from("fotos").select("caminho").eq("id", id).maybeSingle();
  if (foto) {
    await supabase.storage.from(BUCKET_FOTOS).remove([foto.caminho]);
    await supabase.from("fotos").delete().eq("id", id);
  }
  revalidatePath("/perfil");
}

export async function apagarPerfil() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");
  const { data: fotos } = await supabase.from("fotos").select("caminho").eq("profile_id", user.id);
  if (fotos?.length) await supabase.storage.from(BUCKET_FOTOS).remove(fotos.map((f) => f.caminho));
  await supabase.from("profiles").delete().eq("id", user.id);
  await supabase.auth.signOut();
  redirect("/");
}

function traduz(msg: string) {
  if (msg.includes("profiles_nascimento_check")) return "Só pode participar quem tem 18 anos ou mais.";
  if (msg.includes("duplicate") || msg.includes("unique")) return "Esse Instagram já está cadastrado.";
  return msg;
}
