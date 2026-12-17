import { createClient } from "@supabase/supabase-js";

// Cliente com a chave secreta do Supabase. Só roda no servidor, nunca vai para o navegador.
export function createAdminClient() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) throw new Error("Falta a variável SUPABASE_SECRET_KEY no Netlify");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
