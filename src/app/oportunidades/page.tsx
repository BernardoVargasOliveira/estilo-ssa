import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { meuVip } from "@/lib/vip";
import { SoVip } from "@/components/SoVip";
import { candidatar } from "./actions";

type Oportunidade = { id: string; titulo: string; marca: string; descricao: string; bairro: string | null; criado_em: string; me_candidatei: boolean; marca_instagram?: string | null; destaque?: boolean; selo?: boolean };

export default async function Oportunidades({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const vip = await meuVip(supabase, !!user);
  if (!vip.ativo) {
    return (
      <SoVip
        titulo="Oportunidades"
        texto="Marcas e promoters de Salvador procurando perfis para publis, eventos e lista VIP. Com o VIP você vê e se candidata."
        logado={!!user}
        volta="/oportunidades"
      />
    );
  }
  const { data } = await rpcLista<Oportunidade>(supabase, "listar_oportunidades");
  const lista = data ?? [];

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <div className="text-center">
        <h1 className="disp glow text-5xl sm:text-7xl">Oportu<span className="text-sol">nidades</span></h1>
        <p className="mt-2 font-semibold">Marcas e promoters procurando perfis. Candidate-se e quem anunciou vê seu perfil e seu mídia kit.</p>
      </div>
      {erro && <p className="glass p-4 text-center font-bold">{erro}</p>}
      {!lista.length && <p className="glass p-5 text-center font-semibold">Nenhuma oportunidade aberta agora. Novas aparecem aqui.</p>}
      {lista.map((o) => (
        <div key={o.id} className="glass space-y-2 p-5">
          <div className="flex flex-wrap items-center gap-2">
            {o.destaque && <span className="stk stk-v text-xs">★ Destaque</span>}
            <span className="stk text-xs">{o.marca}</span>
            {o.selo && <span className="stk stk-w text-xs">Marca parceira</span>}
            {o.marca_instagram && (
              <a href={`https://instagram.com/${o.marca_instagram}`} target="_blank" rel="noopener noreferrer" className="stk stk-v text-xs">@{o.marca_instagram} · verificada</a>
            )}
            {o.bairro && <span className="stk stk-w text-xs">{o.bairro}</span>}
          </div>
          <h2 className="disp text-4xl">{o.titulo}</h2>
          <p className="whitespace-pre-line text-sm font-semibold">{o.descricao}</p>
          {o.me_candidatei ? (
            <p className="stk stk-v text-sm">Você se candidatou</p>
          ) : (
            <form action={candidatar}>
              <input type="hidden" name="id" value={o.id} />
              <button className="pill pill-sm pw">Tenho interesse</button>
            </form>
          )}
        </div>
      ))}
      <p className="text-center text-xs font-semibold">O site só faz a ponte. Combine valores e detalhes direto com a marca e nunca pague para participar.</p>
    </div>
  );
}
