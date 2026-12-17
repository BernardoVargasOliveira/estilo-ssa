import type { Metadata } from "next";
import Link from "next/link";
import { Big_Shoulders, DM_Sans } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

const display = Big_Shoulders({ subsets: ["latin"], weight: ["800", "900"], variable: "--fonte-display" });
const corpo = DM_Sans({ subsets: ["latin"], weight: ["400", "600", "800"], variable: "--fonte-corpo" });

export const metadata: Metadata = {
  title: "Estilo SSA: quem tem mais estilo em Salvador?",
  description: "Dois looks, um toque. Vote em quem tem mais estilo em Salvador. Rankings de mulheres, homens e misto.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="pt-BR" className={`${display.variable} ${corpo.variable}`}>
      <body className="font-sans antialiased">
        <header className="sticky top-0 z-10 bg-[#ff2d95]/60 backdrop-blur-md">
          <nav className="mx-auto flex max-w-4xl items-center gap-4 px-4 py-2 text-sm font-bold">
            <Link href="/" className="disp mr-auto text-3xl">
              Estilo <span className="text-sol">SSA</span>
            </Link>
            <Link href="/votar" className="hover:underline">Votar</Link>
            <Link href="/ranking" className="hover:underline">Ranking</Link>
            <Link href={user ? "/perfil" : "/entrar"} className="pill pill-sm pw">
              {user ? "Meu perfil" : "Entrar"}
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-4xl px-4 pb-10 pt-4 text-center text-xs font-bold uppercase tracking-widest text-white/85">
          Só participa quem se cadastra, 18+ · <Link href="/termos" className="underline">Termos</Link>
        </footer>
      </body>
    </html>
  );
}
