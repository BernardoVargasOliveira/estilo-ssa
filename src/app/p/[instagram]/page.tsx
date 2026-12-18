import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
import { capas, rpcLista } from "@/lib/dados";
import { FotoCard } from "@/components/FotoCard";
import { Avatar } from "@/components/Avatar";
import type { Foto, Perfil } from "@/lib/tipos";
import { CopiarLink } from "./CopiarLink";
import { BotaoCurtir } from "@/components/BotaoCurtir";
import { AcoesPerfil } from "@/components/AcoesPerfil";
import { BloquearDenunciar } from "@/components/Denunciar";
import type { Social } from "@/lib/social";
import { meuParceiro, type MidiaKit } from "@/lib/marcas";
import { KitMarca } from "./KitMarca";
import { meuVip } from "@/lib/vip";

type Props = { params: Promise<{ instagram: string }>; searchParams?: Promise<{ erro?: string }> };

async function carregar(instagram: string) {
  const supabase = await createClient();
  const { data: perfil } = await supabase
    .from("profiles")
    .select("*")
    .eq("instagram", instagram.toLowerCase())
    .eq("status", "aprovado")
    .maybeSingle<Perfil>();
  return { supabase, perfil };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { instagram } = await params;
  const { perfil } = await carregar(instagram);
  return { title: perfil ? `Vote em ${perfil.nome} · Estilo SSA` : "Estilo SSA" };
}

export default async function PaginaPerfil({ params, searchParams }: Props) {
  const { instagram } = await params;
  const { erro } = (await searchParams) ?? {};
  const { supabase, perfil } = await carregar(instagram);
  if (!perfil) notFound();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const logado = !!user;
  const proprio = user?.id === perfil.id;
  const volta = `/p/${perfil.instagram}`;

  const [{ data: fotos }, { count }, { data: topo }, { data: curtidas }, { data: socialRows }] = await Promise.all([
    supabase.from("fotos").select("*").eq("profile_id", perfil.id).order("criado_em").returns<Foto[]>(),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "aprovado")
      .eq("categoria", perfil.categoria)
      .gt("rating", perfil.rating),
    supabase
      .from("profiles")
      .select("*")
      .eq("status", "aprovado")
      .eq("categoria", perfil.categoria)
      .neq("id", perfil.id)
      .order("rating", { ascending: false })
      .limit(4)
      .returns<Perfil[]>(),
    rpcLista<{ foto_id: string; total: number; curti: boolean }>(supabase, "curtidas_perfil", { p_profile: perfil.id }),
    rpcLista<Social>(supabase, "social_perfil", { p_profile: perfil.id }),
  ]);
  const { data: ehVip } = await supabase.rpc("eh_vip", { p_user: perfil.id });
  const souVip = logado && !proprio ? (await meuVip(supabase, true)).ativo : false;
  // Mídia kit: a função só devolve algo para marca aprovada ou admin
  const { data: kits } = logado && !proprio ? await rpcLista<MidiaKit>(supabase, "midia_kit_de", { p_profile: perfil.id }) : { data: null };
  const kit = kits?.[0];
  const parceiro = logado && !proprio ? await meuParceiro(supabase) : null;
  const curtidasPor = new Map((curtidas ?? []).map((c) => [c.foto_id, c]));
  const social: Social = socialRows?.[0] ?? { seguidores: 0, sigo: false, conexao: null, conexao_id: null, eu_aprovado: false };
  const coracao = (fotoId: string) => {
    const c = curtidasPor.get(fotoId);
    return <BotaoCurtir fotoId={fotoId} total={c?.total ?? 0} curti={!!c?.curti} logado={logado} volta={volta} proprio={proprio} />;
  };
  const posicao = (count ?? 0) + 1;
  const rivais = topo ?? [];
  const capaRivais = await capas(supabase, rivais.map((r) => r.id));
  const capa = fotos?.[0];
  const rotulo = perfil.categoria === "mulher" ? "Mulheres" : "Homens";
  const duelos = perfil.vitorias + perfil.derrotas;
  const taxa = duelos ? Math.round((perfil.vitorias / duelos) * 100) : 0;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  return (
    <div className="wrap max-w-5xl space-y-10 py-8">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
        <div className="relative mx-auto w-full max-w-sm">
          <div className="card aspect-[3/4] -rotate-2 shadow-[0_0_0_5px_#fff,0_24px_60px_rgba(90,0,60,.5)]">
            <FotoCard url={capa && urlFoto(capa.caminho)} alt={perfil.nome} sizes="(max-width:768px) 100vw, 400px" />
            {capa && coracao(capa.id)}
          </div>
          <div className="vs disp" style={{ left: "auto", right: -14, top: 22, width: 86, height: 86, fontSize: 34, transform: "rotate(12deg)", animation: "none" }}>
            #{posicao}
          </div>
        </div>
        <div className="text-center md:text-left">
          <p className="stk text-sm">{perfil.bairro} · {rotulo}</p>
          {ehVip === true && <span className="stk stk-v ml-2 text-sm">VIP</span>}
          <h1 className="disp glow mt-3 text-7xl sm:text-9xl">{perfil.nome}</h1>
          {perfil.bio && <p className="mt-2 text-lg font-semibold">{perfil.bio}</p>}
          <div className="mt-6 grid grid-cols-3 gap-3">
            {[
              [perfil.rating, "pontos"],
              [perfil.vitorias, "vitórias"],
              [`${taxa}%`, "dos duelos"],
            ].map(([n, t]) => (
              <div key={t} className="glass p-3 text-center">
                <div className="disp text-4xl text-sol">{n}</div>
                <div className="text-xs font-bold uppercase tracking-wider">{t}</div>
              </div>
            ))}
          </div>
          {!!perfil.popularidade && (
            <p className="mt-3 text-sm font-extrabold">♥ {perfil.popularidade} de popularidade <span className="font-semibold opacity-85">(todos os votos recebidos)</span></p>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href={`/votar?foco=${perfil.id}`} className="pill pw flex-1">Votar em {perfil.nome} →</Link>
            <a href={`https://instagram.com/${perfil.instagram}`} target="_blank" rel="noopener noreferrer" className="pill po flex-1">
              Instagram @{perfil.instagram}
            </a>
          </div>
          {parceiro && !social.eu_aprovado ? (
            // Marca ou promoter: o contato é pela proposta, não por pedido de conversa
            kit ? (
              <a href="#midia-kit" className="pill py mt-3 block w-full">Ver mídia kit e mandar proposta ↓</a>
            ) : (
              <p className="mt-3 text-xs font-semibold">Este perfil não está no catálogo. Só membros VIP com mídia kit recebem propostas.</p>
            )
          ) : (
            <AcoesPerfil perfilId={perfil.id} nome={perfil.nome} social={social} logado={logado} proprio={proprio} volta={volta} vip={souVip} />
          )}
          <CopiarLink url={`${site}/p/${perfil.instagram}`} />
        </div>
      </div>

      {kit && (
        <KitMarca kit={kit} membroId={perfil.id} nome={perfil.nome} podePropor={parceiro?.status === "aprovado"} volta={`${volta}#midia-kit`} erro={erro} />
      )}

      {fotos && fotos.length > 1 && (
        <section>
          <h2 className="disp glow text-4xl">Looks</h2>
          <div className="strip mt-4">
            {fotos.slice(1).map((f, i) => (
              <div key={f.id} className={`card aspect-[3/4] w-48 sm:w-56 ${i % 2 ? "r" : ""}`}>
                <FotoCard url={urlFoto(f.caminho)} alt={perfil.nome} sizes="224px" />
                {coracao(f.id)}
              </div>
            ))}
          </div>
        </section>
      )}

      {rivais.length > 0 && (
        <section>
          <h2 className="disp glow text-4xl">No topo de {rotulo}</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {rivais.map((r) => (
              <Link key={r.id} href={`/p/${r.instagram}`} className="glass rk flex items-center gap-3 p-3">
                <Avatar url={capaRivais.get(r.id) && urlFoto(capaRivais.get(r.id)!)} alt={r.nome} />
                <div className="min-w-0">
                  <div className="truncate font-extrabold">{r.nome}</div>
                  <div className="text-xs font-semibold">{r.rating} pts</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!proprio && (
        <BloquearDenunciar alvoId={perfil.id} nome={perfil.nome} logado={logado} volta={volta} />
      )}
    </div>
  );
}
