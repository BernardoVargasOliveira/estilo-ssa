"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { criarCobrancaVip } from "@/lib/pagamentos";
import { cpfValido, ErroAsaas } from "@/lib/asaas";

export async function assinarVip(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/vip");

  const chave = formData.get("plano") === "vitalicio" ? "vitalicio" : "mensal";
  const cpf = String(formData.get("cpf") ?? "").trim() || undefined;
  if (cpf && !cpfValido(cpf)) redirect("/vip?erro=cpf");

  const { data: perfil } = await supabase.from("profiles").select("nome").eq("id", user.id).maybeSingle<{ nome: string }>();
  const nome = perfil?.nome ?? user.email?.split("@")[0] ?? "Cliente Estilo SSA";

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const site = host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : process.env.NEXT_PUBLIC_SITE_URL!;

  let destino: string;
  try {
    destino = await criarCobrancaVip(user, nome, cpf, site, chave);
  } catch (e) {
    if (e instanceof Error && e.message === "CPF_NECESSARIO") redirect("/vip?erro=cpf");
    if (e instanceof ErroAsaas && e.status === 400 && /cpf/i.test(e.message)) redirect("/vip?erro=cpf");
    console.error("cobrança vip", e);
    redirect("/vip?erro=1");
  }
  redirect(destino);
}
