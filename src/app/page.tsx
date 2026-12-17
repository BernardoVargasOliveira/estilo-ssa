import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { BAIRROS } from "@/lib/constantes";
import { capas } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { FotoCard } from "@/components/FotoCard";
import type { Perfil } from "@/lib/tipos";

export default async function Home() {
  const supabase = await createClient();
  const { data: top } = await supabase
    .from("profiles")
    .select("*")
    .eq("status", "aprovado")
    .order("rating", { ascending: false })
    .limit(4)
    .returns<Perfil[]>();
  const capa = await capas(supabase, (top ?? []).map((p) => p.id));
  const faixa = BAIRROS.slice(0, 10).join(" ✦ ") + " ✦ ";

  return (
    <>
      <section className="py-6 text-center">
        <p className="stk mb-4 text-sm">Salvador · temporada de verão</p>
        <h1 className="disp glow text-6xl sm:text-8xl">
          Quem tem mais
          <br />
          <span className="text-sol text-[1.25em]">estilo</span> em SSA?
        </h1>
        <p className="mx-auto mt-5 max-w-md text-lg font-semibold">
          Dois looks, um toque. Você decide quem sobe no ranking da cidade.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/votar" className="pill pw">Começar a votar →</Link>
          <Link href="/ranking" className="pill po">Ver ranking</Link>
        </div>
      </section>

      <div className="marq disp -mx-4 my-6 -rotate-2 bg-sol py-2 text-3xl text-rosa">
        <span>{faixa.repeat(4)}</span>
      </div>

      {!!top?.length && (
        <section className="mt-8">
          <h2 className="disp glow mb-4 text-4xl">Em alta agora</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {top.map((p, i) => (
              <Link key={p.id} href={`/p/${p.instagram}`} className={`card aspect-[3/4] ${i % 2 ? "r" : ""}`}>
                <FotoCard url={capa.get(p.id) && urlFoto(capa.get(p.id)!)} alt={p.nome} sizes="(max-width:640px) 50vw, 25vw" />
                <div className="nm">
                  <div className="disp text-2xl">{p.nome}</div>
                  <div className="text-xs font-semibold">{p.categoria === "mulher" ? "Mulheres" : "Homens"} · {p.bairro}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="glass mt-10 p-6 text-center">
        <h2 className="disp text-4xl">Bora participar?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold">
          Cadastre seu perfil com seu Instagram e seus looks. Depois da aprovação você entra nos rankings e ganha seu link de voto para os stories.
        </p>
        <Link href="/perfil" className="pill py mt-5">Criar meu perfil</Link>
      </section>
    </>
  );
}
