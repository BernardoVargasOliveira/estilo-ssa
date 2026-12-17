"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { criarCheckoutVip } from "@/lib/mercadopago";

export async function assinarVip(formData: FormData) {
  const chave = formData.get("plano") === "vitalicio" ? "vitalicio" : "mensal";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/vip");

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const site = host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : process.env.NEXT_PUBLIC_SITE_URL!;

  let destino: string;
  try {
    destino = await criarCheckoutVip(user.id, user.email, site, chave);
  } catch (e) {
    console.error("checkout vip", e);
    redirect("/vip?erro=1");
  }
  redirect(destino);
}
