import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS, lerCategoria } from "@/lib/constantes";
import { Filtros } from "@/components/Filtros";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";
import { meuVip, VOTOS_GRATIS } from "@/lib/vip";
import { Duelo } from "./Duelo";

export const dynamic = "force-dynamic";

export default async function Votar({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; b?: string; foco?: string }>;
}) {
  const { c: cRaw, b, foco } = await searchParams;
  const c = lerCategoria(cRaw);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase.rpc("sortear_duelo", {
    p_categoria: CATEGORIAS[c].valor,
    p_bairro: b ?? null,
    p_foco: foco ?? null,
  });
  const par = (data ?? []) as Perfil[];

  const q = new URLSearchParams({ c });
  if (b) q.set("b", b);
  const proximo = `/votar?${q}`;

  if (par.length < 2) {
    return (
      <div className="wrap max-w-4xl space-y-6 py-8 text-center">
        <Titulo />
        <Filtros base="/votar" c={c} b={b} />
        <p className="font-semibold">Ainda não há perfis suficientes para um duelo aqui.</p>
        <Link href="/perfil" className="pill py">Seja o primeiro: crie seu perfil</Link>
      </div>
    );
  }

  const { data: fotos } = await supabase
    .from("fotos")
    .select("*")
    .in("profile_id", par.map((p) => p.id))
    .order("criado_em")
    .returns<Foto[]>();
  const lado = (p: Perfil) => {
    const f = (fotos ?? []).find((x) => x.profile_id === p.id);
    return {
      id: p.id,
      nome: p.nome,
      instagram: p.instagram,
      bairro: p.bairro,
      rating: p.rating,
      rotulo: p.categoria === "mulher" ? "Mulheres" : "Homens",
      foto: f ? urlFoto(f.caminho) : undefined,
    };
  };

  const { data: votosHoje } = user ? await supabase.rpc("meus_votos_hoje") : { data: 0 };
  const vip = await meuVip(supabase, !!user);

  return (
    <div className="wrap max-w-4xl space-y-6 py-8">
      <Titulo />
      {!foco && <Filtros base="/votar" c={c} b={b} />}
      <Duelo key={par.map((p) => p.id).join()} a={lado(par[0])} b={lado(par[1])} logado={!!user} proximo={proximo} votosHoje={Number(votosHoje ?? 0)} limite={vip.ativo ? null : VOTOS_GRATIS} />
      <div className="text-center">
        <Link href="/ranking" className="pill pw">● Ranking →</Link>
      </div>
    </div>
  );
}

function Titulo() {
  return (
    <div className="text-center">
      <h1 className="disp glow text-6xl sm:text-7xl">
        Quem tem mais <span className="text-sol">estilo</span>?
      </h1>
      <p className="mt-2 text-xs font-bold uppercase tracking-[.25em]">Toque para escolher · ou use ← →</p>
    </div>
  );
}
