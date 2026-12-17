import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Aceita os dois formatos de link do Supabase:
// - token_hash + type (funciona em qualquer navegador/celular)
// - code (PKCE; só funciona no mesmo navegador que pediu o link)
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const nextRaw = searchParams.get("next") ?? "/perfil";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/perfil";

  const supabase = await createClient();
  let erro: string | undefined;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    erro = error?.message;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    erro = error?.message;
  } else {
    erro = searchParams.get("error_description") ?? "Link sem código";
  }

  if (!erro) return NextResponse.redirect(`${origin}${next}`);
  return NextResponse.redirect(
    `${origin}/entrar?erro=${encodeURIComponent(`Não deu para entrar com esse link (${erro}). Peça um novo.`)}`,
  );
}
