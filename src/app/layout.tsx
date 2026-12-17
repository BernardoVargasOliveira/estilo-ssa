import type { Metadata } from "next";
import { Moldura } from "@/components/Moldura";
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
        <Moldura logado={!!user} parceiro={ehParceiro} avisos={Number(avisos) || 0}>
          {children}
        </Moldura>
      </body>
    </html>
  );
}
