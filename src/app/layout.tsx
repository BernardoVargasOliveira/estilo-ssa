import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "Estilo SSA: quem tem mais estilo em Salvador",
  description: "Vote em quem tem mais estilo em Salvador. Rankings de mulheres, homens e misto.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-neutral-950 text-neutral-100 antialiased">
        <header className="sticky top-0 z-10 border-b border-neutral-800 bg-neutral-950/90 backdrop-blur">
          <nav className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3 text-sm">
            <Link href="/" className="mr-auto text-base font-bold tracking-tight">
              Estilo <span className="text-amber-400">SSA</span>
            </Link>
            <Link href="/votar" className="hover:text-amber-400">Votar</Link>
            <Link href="/ranking" className="hover:text-amber-400">Ranking</Link>
            {user ? (
              <Link href="/perfil" className="hover:text-amber-400">Meu perfil</Link>
            ) : (
              <Link href="/entrar" className="rounded-full bg-amber-400 px-3 py-1 font-semibold text-neutral-950">
                Entrar
              </Link>
            )}
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 py-8 text-xs text-neutral-500">
          Só participa quem se cadastra, com 18 anos ou mais. <Link href="/termos" className="underline">Termos e privacidade</Link>
        </footer>
      </body>
    </html>
  );
}
