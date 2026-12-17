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
  const { data: avisos } = user ? await supabase.rpc("contador_social") : { data: 0 };
  const { data: parceiros } = user ? await supabase.rpc("meu_parceiro") : { data: null };
  const ehParceiro = !!(parceiros as unknown[] | null)?.length;

  return (
    <html lang="pt-BR" className={`${display.variable} ${corpo.variable}`}>
      <body className="font-sans antialiased">
        <header className="sticky top-0 z-20 bg-[#ff3b8d] shadow-[0_6px_24px_rgba(110,0,70,.25)]">
          <nav className="wrap flex items-center gap-3 py-2 text-[13px] font-bold sm:gap-4 sm:text-sm">
            <Link href="/" className="disp mr-auto text-2xl sm:text-3xl">
              Estilo <span className="text-sol">SSA</span>
            </Link>
            <Link href="/votar" className="hover:underline">Votar</Link>
            <Link href="/ranking" className="hover:underline">Ranking</Link>
            {ehParceiro ? (
              <Link href="/marcas" className="text-sol hover:underline">Catálogo</Link>
            ) : (
              <Link href="/vip" className="text-sol hover:underline">VIP</Link>
            )}
            {user && <Link href="/perto" className="hover:underline">Perto</Link>}
            {user && (
              <Link href={ehParceiro ? "/propostas" : "/conversas"} className="flex items-center gap-1 hover:underline">
                Papo
                {!!avisos && <span className="badge">{avisos > 99 ? "99+" : avisos}</span>}
              </Link>
            )}
            <Link href={user ? "/perfil" : "/entrar"} className="pill pill-sm pw">
              {user ? "Meu perfil" : "Entrar"}
            </Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="wrap pb-10 pt-6 text-center text-xs font-bold uppercase tracking-widest text-white/85">
          Só participa quem se cadastra, 18+ · <Link href="/marcas" className="underline">Para marcas e promoters</Link> · <Link href="/termos" className="underline">Termos</Link>
        </footer>
      </body>
    </html>
  );
}
