import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { BAIRROS } from "@/lib/constantes";
import { capas } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { FotoCard } from "@/components/FotoCard";
import { Podio } from "@/components/Podio";
import { Avatar } from "@/components/Avatar";
import type { Perfil } from "@/lib/tipos";

type EmAlta = { id: string; nome: string; instagram: string; bairro: string; categoria: string; vitorias_semana: number };

const PASSOS = [
  ["Vote", "Aparecem dois looks. Toque no que tem mais estilo. Cada voto mexe no ranking na hora."],
  ["Suba", "Quanto mais duelos você ganha, mais alto fica no ranking do seu bairro e da cidade."],
  ["Brilhe", "Quem está no topo ganha seguidores, destaque e convites de marcas e eventos de Salvador."],
];

export default async function Home({ searchParams }: { searchParams: Promise<{ pc?: string }> }) {
  const { pc } = await searchParams;
  const podioCat = pc === "homens" ? "homem" : "mulher";
  const supabase = await createClient();

  const [{ data: todos }, { data: alta }, { data: stats }] = await Promise.all([
    supabase.from("profiles").select("*").eq("status", "aprovado").order("rating", { ascending: false }).limit(500).returns<Perfil[]>(),
    supabase.rpc("em_alta_semana", { p_limite: 10 }),
    supabase.rpc("estatisticas"),
  ]);
  const perfis = todos ?? [];
  const emAlta = (alta ?? []) as EmAlta[];
  const numeros = (stats as { perfis: number; votos_hoje: number }[] | null)?.[0];

  const capa = await capas(supabase, [...new Set([...perfis.slice(0, 60).map((p) => p.id), ...emAlta.map((p) => p.id)])]);
  const foto = (p: { id: string }) => (capa.get(p.id) ? urlFoto(capa.get(p.id)!) : undefined);

  const colagem = [perfis[0], perfis.find((p) => p.categoria !== perfis[0]?.categoria) ?? perfis[1], perfis[2]].filter(Boolean) as Perfil[];
  const podio = perfis.filter((p) => p.categoria === podioCat).slice(0, 3);
  const bairros = BAIRROS.filter((b) => b !== "Outro").map((b) => {
    const l = perfis.filter((p) => p.bairro === b);
    return { bairro: b, lider: l[0], total: l.length };
  }).sort((x, y) => y.total - x.total).slice(0, 8);
  const faixa = BAIRROS.slice(0, 10).join(" ✦ ") + " ✦ ";

  return (
    <>
      <section className="wrap grid items-center gap-10 py-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="text-center lg:text-left">
          <p className="stk mb-5 text-sm">Salvador · temporada de verão</p>
          <h1 className="disp glow text-6xl sm:text-8xl">
            Quem tem mais <span className="inline-block text-[1.2em] text-sol">estilo</span> em SSA?
          </h1>
          <p className="mx-auto mt-5 max-w-md text-lg font-semibold lg:mx-0">
            Dois looks, um toque. Você decide quem sobe no ranking da cidade, e ainda descobre gente pra seguir.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <Link href="/votar" className="pill pw">Começar a votar →</Link>
            <Link href="/perfil" className="pill po">Quero participar</Link>
          </div>
          {numeros && (
            <div className="mt-8 flex justify-center gap-8 lg:justify-start">
              {[
                [numeros.perfis, "perfis"],
                [BAIRROS.length - 1, "bairros"],
                [numeros.votos_hoje.toLocaleString("pt-BR"), "votos hoje"],
              ].map(([n, t]) => (
                <div key={t}>
                  <div className="disp text-5xl text-sol">{n}</div>
                  <div className="text-xs font-bold uppercase tracking-widest">{t}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="relative mx-auto h-[420px] w-full max-w-[460px] sm:h-[500px]">
          {colagem[1] && (
            <Link href={`/p/${colagem[1].instagram}`} className="card flt2 absolute left-0 top-10 aspect-[3/4] w-[44%] -rotate-[9deg]">
              <FotoCard url={foto(colagem[1])} alt={colagem[1].nome} sizes="200px" />
              <div className="nm"><div className="disp text-2xl">{colagem[1].nome}</div></div>
            </Link>
          )}
          {colagem[2] && (
            <Link href={`/p/${colagem[2].instagram}`} className="card flt2 absolute right-0 top-16 aspect-[3/4] w-[44%] rotate-[8deg]">
              <FotoCard url={foto(colagem[2])} alt={colagem[2].nome} sizes="200px" />
              <div className="nm"><div className="disp text-2xl">{colagem[2].nome}</div></div>
            </Link>
          )}
          {colagem[0] ? (
            <Link
              href={`/p/${colagem[0].instagram}`}
              className="card flt absolute left-[24%] top-0 z-10 aspect-[3/4] w-[52%] shadow-[0_0_0_5px_#fff,0_24px_60px_rgba(90,0,60,.5)]"
            >
              <FotoCard url={foto(colagem[0])} alt={colagem[0].nome} sizes="240px" />
              <div className="nm">
                <div className="disp text-3xl">{colagem[0].nome}</div>
                <div className="text-xs font-semibold">{colagem[0].bairro}</div>
              </div>
            </Link>
          ) : (
            <div className="card absolute left-[24%] top-0 z-10 aspect-[3/4] w-[52%]">
              <FotoCard alt="" sizes="240px" />
              <div className="nm"><div className="disp text-3xl">Você aqui?</div></div>
            </div>
          )}
          {colagem[0] && <span className="stk absolute left-[30%] top-[2%] z-20 text-sm">#1 da cidade</span>}
          {emAlta[0] && (
            <span className="stk stk-w absolute bottom-[12%] left-[4%] z-20 rotate-[5deg] text-sm">
              ♥ {emAlta[0].nome}: {emAlta[0].vitorias_semana} vitórias na semana
            </span>
          )}
        </div>
      </section>

      <div className="marq faixa disp my-8 -rotate-2 bg-sol py-2.5 text-3xl text-rosa sm:text-4xl">
        <span>{faixa.repeat(6)}</span>
      </div>

      <section className="wrap py-6">
        <h2 className="disp glow text-center text-5xl sm:text-6xl">Como funciona</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {PASSOS.map(([t, d], i) => (
            <div key={t} className="glass p-6">
              <div className="disp text-7xl text-sol">{i + 1}</div>
              <div className="disp mt-1 text-4xl">{t}</div>
              <p className="mt-2 text-sm font-semibold">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {perfis.length > 0 && (
        <section className="wrap py-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="disp glow text-5xl sm:text-6xl">Pódio ao vivo</h2>
            <div className="flex gap-2">
              {[["mulheres", "Mulheres", "mulher"], ["homens", "Homens", "homem"]].map(([k, l, v]) => (
                <Link key={k} href={`/?pc=${k}#podio`} scroll={false} className={`chip ${v === podioCat ? "chip-on" : "chip-off"}`}>
                  {l}
                </Link>
              ))}
            </div>
          </div>
          <div id="podio" className="mt-6">
            {podio.length ? <Podio perfis={podio} foto={foto} /> : <p className="font-semibold">Ainda sem perfis nessa categoria.</p>}
          </div>
          <div className="mt-6 text-center">
            <Link href="/ranking" className="pill pw">Ver ranking completo →</Link>
          </div>
        </section>
      )}

      {emAlta.length > 0 && (
        <section className="bg-[rgba(110,0,70,.22)] py-8">
          <div className="wrap">
            <h2 className="disp glow text-5xl">Em alta na semana</h2>
            <div className="strip mt-5">
              {emAlta.map((p, i) => (
                <Link key={p.id} href={`/p/${p.instagram}`} className={`card aspect-[3/4] w-40 sm:w-48 ${i % 2 ? "r" : ""}`}>
                  <FotoCard url={foto(p)} alt={p.nome} sizes="192px" />
                  <span className="stk stk-v absolute left-2 top-2 text-xs">+{p.vitorias_semana} vitórias</span>
                  <div className="nm">
                    <div className="disp text-2xl">{p.nome}</div>
                    <div className="text-xs font-semibold">{p.bairro}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="wrap py-10">
        <h2 className="disp glow text-5xl">Ranking por bairro</h2>
        <p className="mt-2 font-semibold">Quem manda em cada canto da cidade.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {bairros.map(({ bairro, lider, total }) => (
            <Link
              key={bairro}
              href={`/ranking?c=misto&b=${encodeURIComponent(bairro)}`}
              className="glass flex items-center gap-3 p-3 transition hover:bg-white/25"
            >
              <Avatar url={lider && foto(lider)} alt={lider?.nome ?? bairro} size={56} />
              <div className="min-w-0">
                <div className="disp truncate text-2xl">{bairro}</div>
                <div className="truncate text-xs font-semibold">{lider ? `Líder: ${lider.nome}` : "Sem perfis ainda"} · {total}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-sol py-12 text-[#c2105f]">
        <div className="wrap grid items-center gap-6 sm:grid-cols-[1fr_auto]">
          <div>
            <h2 className="disp text-5xl sm:text-7xl">Bora participar?</h2>
            <p className="mt-2 max-w-xl font-bold">
              Cadastre seu perfil com seu Instagram e seus looks. Depois da aprovação você entra nos rankings e ganha um link de voto para os stories.
            </p>
          </div>
          <Link href="/perfil" className="pill pk">Criar meu perfil →</Link>
        </div>
      </section>
    </>
  );
}
