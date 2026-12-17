import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { BAIRROS } from "@/lib/constantes";
import { Avatar } from "@/components/Avatar";
import { meuParceiro, reais, seguidoresBR } from "@/lib/marcas";
import { criarOportunidadeParceiro, encerrarOportunidadeParceiro } from "../actions";

export const metadata = { title: "Minhas oportunidades · Estilo SSA" };

type Candidato = {
  id: string; nome: string; instagram: string; bairro: string; capa: string | null;
  seguidores: number | null; conferido: boolean | null;
  preco_story: number | null; preco_reels: number | null; preco_evento: number | null; preco_pacote: number | null; permuta: boolean | null;
};
type Op = { id: string; titulo: string; descricao: string; bairro: string | null; ativa: boolean; criado_em: string; candidatos: Candidato[] };

export default async function MinhasOportunidades({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/marcas/oportunidades");
  const parceiro = await meuParceiro(supabase);
  if (parceiro?.status !== "aprovado") redirect("/marcas");

  const { data, error } = await rpcLista<Op>(supabase, "minhas_oportunidades_parceiro");
  const lista = data ?? [];

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <div className="flex items-end justify-between gap-3">
        <h1 className="disp glow text-5xl sm:text-6xl">Minhas <span className="text-sol">vagas</span></h1>
        <Link href="/marcas" className="pill pill-sm po">Catálogo</Link>
      </div>
      <p className="font-semibold">Publique uma vaga aberta (publi, evento, lista VIP, desfile). Os membros VIP veem em Oportunidades e se candidatam; você vê aqui quem se candidatou, com o mídia kit.</p>
      {(erro || error) && <p className="glass p-4 text-sm font-bold">{erro ?? error?.message}</p>}

      <form action={criarOportunidadeParceiro} className="glass space-y-3 p-5">
        <p className="lbl">Nova oportunidade · publicada como {parceiro.nome}</p>
        <input name="titulo" required minLength={3} maxLength={80} placeholder="Ex.: Modelos para desfile de verão" className="inp" />
        <textarea name="descricao" required minLength={3} maxLength={600} rows={4} placeholder="O que é, quando, onde, quanto paga ou se é permuta" className="inp" />
        <select name="bairro" defaultValue="" className="inp">
          <option value="">Toda Salvador</option>
          {BAIRROS.map((b) => <option key={b}>{b}</option>)}
        </select>
        <button className="pill pill-sm pw">Publicar</button>
      </form>

      {!lista.length && !error && <p className="glass p-5 text-center font-semibold">Você ainda não publicou nenhuma oportunidade.</p>}
      {lista.map((o) => (
        <div key={o.id} className={`glass space-y-3 p-5 ${o.ativa ? "" : "opacity-70"}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`stk text-xs ${o.ativa ? "stk-v" : "stk-w"}`}>{o.ativa ? "Aberta" : "Encerrada"}</span>
            {o.bairro && <span className="stk stk-w text-xs">{o.bairro}</span>}
          </div>
          <h2 className="disp text-3xl">{o.titulo}</h2>
          <p className="whitespace-pre-line text-sm font-semibold">{o.descricao}</p>
          <p className="lbl">{o.candidatos.length} {o.candidatos.length === 1 ? "candidato" : "candidatos"}</p>
          <ul className="space-y-2">
            {o.candidatos.map((c) => {
              const menor = [c.preco_story, c.preco_reels, c.preco_evento, c.preco_pacote].filter((v): v is number => v != null);
              return (
                <li key={c.id}>
                  <Link href={`/p/${c.instagram}#midia-kit`} className="rk flex items-center gap-3 p-2">
                    <Avatar url={c.capa ? urlFoto(c.capa) : undefined} alt={c.nome} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="font-extrabold">{c.nome} <span className="text-xs font-semibold">@{c.instagram} · {c.bairro}</span></div>
                      <div className="text-xs font-bold">
                        {c.seguidores != null ? `${seguidoresBR(c.seguidores)} seguidores${c.conferido ? " (conferido)" : ""}` : "sem mídia kit"}
                        {menor.length > 0 && ` · a partir de ${reais(Math.min(...menor))}`}
                        {c.permuta && " · aceita permuta"}
                      </div>
                    </div>
                    <span className="text-xs font-bold underline">ver e propor</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {o.ativa && (
            <form action={encerrarOportunidadeParceiro}>
              <input type="hidden" name="id" value={o.id} />
              <button className="text-xs font-bold underline">Encerrar oportunidade</button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
