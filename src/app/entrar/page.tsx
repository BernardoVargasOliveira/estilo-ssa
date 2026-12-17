import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function enviarLink(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const volta = String(formData.get("volta") ?? "/perfil");
  const h = await headers();
  const origem = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origem}/auth/confirm?next=${encodeURIComponent(volta)}` },
  });
  redirect(error ? `/entrar?erro=${encodeURIComponent(error.message)}` : "/entrar?enviado=1");
}

async function entrarComSenha(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  const voltaRaw = String(formData.get("volta") ?? "/perfil");
  const volta = voltaRaw.startsWith("/") && !voltaRaw.startsWith("//") ? voltaRaw : "/perfil";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) redirect(`/entrar?erro=${encodeURIComponent("E-mail ou senha incorretos.")}`);
  redirect(volta);
}

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<{ volta?: string; enviado?: string; erro?: string }>;
}) {
  const { volta, enviado, erro } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-4 py-8">
      <h1 className="disp glow text-6xl">Entrar</h1>
      {enviado ? (
        <p className="glass p-4 font-semibold">Enviamos um link para o seu e-mail. Abra o link para entrar (pode levar 1 minuto para chegar).</p>
      ) : (
        <form action={enviarLink} className="space-y-3">
          <input type="hidden" name="volta" value={volta?.startsWith("/") ? volta : "/perfil"} />
          <input
            name="email"
            type="email"
            required
            placeholder="seu@email.com"
            className="inp"
          />
          <button className="pill pw w-full">Receber link de acesso</button>
          <p className="text-xs font-semibold">Sem senha: você recebe um link por e-mail.</p>
        </form>
      )}
      <details className="glass p-4">
        <summary className="cursor-pointer font-extrabold uppercase tracking-wider">Entrar com senha</summary>
        <form action={entrarComSenha} className="mt-3 space-y-3">
          <input type="hidden" name="volta" value={volta?.startsWith("/") ? volta : "/perfil"} />
          <input name="email" type="email" required autoComplete="email" placeholder="seu@email.com" className="inp" />
          <input name="senha" type="password" required autoComplete="current-password" placeholder="Senha" className="inp" />
          <button className="pill py w-full">Entrar</button>
        </form>
      </details>
      {erro && <p className="text-sm font-bold">{erro}</p>}
    </div>
  );
}
