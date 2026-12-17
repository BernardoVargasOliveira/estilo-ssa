import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function enviarLink(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const volta = String(formData.get("volta") ?? "/");
  const h = await headers();
  const origem = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origem}/auth/confirm?next=${encodeURIComponent(volta)}` },
  });
  redirect(error ? `/entrar?erro=${encodeURIComponent(error.message)}` : "/entrar?enviado=1");
}

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<{ volta?: string; enviado?: string; erro?: string }>;
}) {
  const { volta, enviado, erro } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-4 py-8">
      <h1 className="text-2xl font-bold">Entrar</h1>
      {enviado ? (
        <p className="text-neutral-300">Enviamos um link para o seu e-mail. Abra no celular para entrar.</p>
      ) : (
        <form action={enviarLink} className="space-y-3">
          <input type="hidden" name="volta" value={volta?.startsWith("/") ? volta : "/"} />
          <input
            name="email"
            type="email"
            required
            placeholder="seu@email.com"
            className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2"
          />
          <button className="w-full rounded-full bg-amber-400 py-2 font-semibold text-neutral-950">Receber link de acesso</button>
          <p className="text-xs text-neutral-500">Sem senha: você recebe um link por e-mail.</p>
        </form>
      )}
      {erro && <p className="text-sm text-red-400">{erro}</p>}
    </div>
  );
}
