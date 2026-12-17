"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { criarCheckoutParceiro } from "@/lib/mercadopago";
import { lerValor, meuParceiro, type TipoParceiro } from "@/lib/marcas";

async function usuario(volta: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?volta=${encodeURIComponent(volta)}`);
  return { supabase, user };
}

function erroEm(url: string, msg: string): never {
  const [base, ancora] = url.split("#");
  redirect(`${base}${base.includes("?") ? "&" : "?"}erro=${encodeURIComponent(msg)}${ancora ? `#${ancora}` : ""}`);
}

export async function cadastrarParceiro(formData: FormData) {
  const { supabase } = await usuario("/marcas");
  const { error } = await supabase.rpc("cadastrar_parceiro", {
    p_nome: String(formData.get("nome") ?? "").trim(),
    p_instagram: String(formData.get("instagram") ?? ""),
    p_tipo: String(formData.get("tipo") ?? ""),
    p_whatsapp: String(formData.get("whatsapp") ?? ""),
    p_sobre: String(formData.get("sobre") ?? ""),
  });
  if (error) erroEm("/marcas?editar=1", error.message);
  revalidatePath("/marcas");
  redirect("/marcas");
}

export async function pagarCadastro() {
  const { supabase, user } = await usuario("/marcas");
  const parceiro = await meuParceiro(supabase);
  if (!parceiro) redirect("/marcas");
  if (parceiro.pago_em) redirect("/marcas");

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const site = host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : process.env.NEXT_PUBLIC_SITE_URL!;
  let destino: string;
  try {
    destino = await criarCheckoutParceiro(user.id, user.email, site, parceiro.tipo as TipoParceiro);
  } catch (e) {
    console.error("checkout parceiro", e);
    redirect("/marcas?erro=" + encodeURIComponent("Não foi possível abrir o pagamento agora. Tente de novo em instantes."));
  }
  redirect(destino);
}

export async function enviarProposta(formData: FormData) {
  const volta = String(formData.get("volta") ?? "/marcas");
  const { supabase } = await usuario(volta);
  const { data, error } = await supabase.rpc("enviar_proposta", {
    p_membro: String(formData.get("membro")),
    p_titulo: String(formData.get("titulo") ?? "").trim(),
    p_mensagem: String(formData.get("mensagem") ?? "").trim(),
    p_valor: lerValor(formData.get("valor")),
  });
  if (error) erroEm(volta, error.message);
  revalidatePath("/propostas");
  redirect(`/propostas/${data}`);
}

export async function responderProposta(formData: FormData) {
  const id = String(formData.get("id"));
  const { supabase } = await usuario(`/propostas/${id}`);
  const { error } = await supabase.rpc("responder_proposta", { p_proposta: id, p_aceitar: formData.get("aceitar") === "1" });
  if (error) erroEm(`/propostas/${id}`, error.message);
  revalidatePath("/", "layout");
  redirect(formData.get("aceitar") === "1" ? `/propostas/${id}` : "/propostas");
}

export async function encerrarProposta(formData: FormData) {
  const id = String(formData.get("id"));
  const { supabase } = await usuario(`/propostas/${id}`);
  await supabase.rpc("encerrar_proposta", { p_proposta: id });
  revalidatePath("/", "layout");
  redirect(`/propostas/${id}`);
}

export async function criarOportunidadeParceiro(formData: FormData) {
  const { supabase } = await usuario("/marcas/oportunidades");
  const { error } = await supabase.rpc("criar_oportunidade_parceiro", {
    p_titulo: String(formData.get("titulo") ?? ""),
    p_descricao: String(formData.get("descricao") ?? ""),
    p_bairro: String(formData.get("bairro") ?? ""),
  });
  if (error) erroEm("/marcas/oportunidades", error.message);
  revalidatePath("/marcas/oportunidades");
}

export async function encerrarOportunidadeParceiro(formData: FormData) {
  const { supabase } = await usuario("/marcas/oportunidades");
  await supabase.rpc("encerrar_minha_oportunidade", { p_id: String(formData.get("id")) });
  revalidatePath("/marcas/oportunidades");
}

export async function salvarMidiaKit(formData: FormData) {
  const { supabase } = await usuario("/perfil");
  const nichos = formData.getAll("nichos").map(String);
  const { error } = await supabase.rpc("salvar_midia_kit", {
    p_seguidores: lerValor(formData.get("seguidores")) ?? 0,
    p_nichos: nichos,
    p_preco_story: lerValor(formData.get("preco_story")),
    p_preco_reels: lerValor(formData.get("preco_reels")),
    p_preco_evento: lerValor(formData.get("preco_evento")),
    p_preco_pacote: lerValor(formData.get("preco_pacote")),
    p_aceita_permuta: formData.get("permuta") === "on",
    p_disponivel: formData.get("disponivel") === "on",
    p_visivel: formData.get("visivel") === "on",
    p_sobre: String(formData.get("sobre") ?? ""),
  });
  if (error) redirect(`/perfil?erro=${encodeURIComponent(error.message)}#midia-kit`);
  revalidatePath("/perfil");
  redirect("/perfil?kit=ok#midia-kit");
}

