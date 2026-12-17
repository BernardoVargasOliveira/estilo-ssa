import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { Avatar } from "@/components/Avatar";
import { BloquearDenunciar } from "@/components/Denunciar";
import { quando, type Mensagem } from "@/lib/social";
import { reais, TIPOS_PARCEIRO, type Proposta } from "@/lib/marcas";
import { Chat } from "@/app/conversas/[id]/Chat";
import { encerrarProposta, responderProposta } from "@/app/marcas/actions";

export const metadata = { title: "Proposta · Estilo SSA" };

export default async function PaginaProposta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?volta=/propostas/${id}`);

  const { data: lista } = await rpcLista<Proposta>(supabase, "minhas_propostas");
  const p = lista?.find((x) => x.id === id);
  if (!p) {
    return (
      <div className="wrap max-w-2xl space-y-4 py-10 text-center">
        <h1 className="disp glow text-5xl">Proposta indisponível</h1>
        <p className="font-semibold">Ela pode ter sido recusada ou fechada por um bloqueio.</p>
        <Link href="/propostas" className="pill pw">Voltar</Link>
      </div>
    );
  }
  const recebida = p.lado === "recebida";

  const { data: mensagens } = p.status === "aceita"
    ? await supabase.from("mensagens_propostas").select("*").eq("proposta_id", id).order("id", { ascending: false }).limit(100)
        .returns<(Mensagem & { proposta_id: string })[]>()
    : { data: [] };
  if (p.nao_lidas > 0) await supabase.rpc("marcar_proposta_lida", { p_proposta: id });

  return (
    <div className="wrap max-w-2xl space-y-4 py-6">
      <div className="flex items-center gap-3">
        <Link href="/propostas" className="pill pill-sm po" aria-label="Voltar">←</Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar url={p.capa ? urlFoto(p.capa) : undefined} alt={p.outro_nome} size={52} />
          <div className="min-w-0">
            <div className="disp truncate text-4xl">{p.outro_nome}</div>
            <div className="text-xs font-semibold">
              {recebida ? (
                <>
                  {p.outro_tipo && TIPOS_PARCEIRO[p.outro_tipo].nome} · <a href={`https://instagram.com/${p.outro_instagram}`} target="_blank" rel="noopener noreferrer" className="underline">@{p.outro_instagram}</a> · <span className="stk stk-v text-[10px]">verificado pelo site</span>
                </>
              ) : (
                <Link href={`/p/${p.outro_instagram}`} className="underline">@{p.outro_instagram} · ver perfil</Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {erro && <p className="glass p-4 text-sm font-bold">{erro}</p>}

      <div className="glass space-y-2 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="stk text-xs">Proposta</span>
          <span className="text-xs font-bold">{quando(p.criado_em)}</span>
          {p.status !== "pendente" && <span className="stk stk-w text-xs">{p.status}</span>}
        </div>
        <h1 className="disp text-4xl">{p.titulo}</h1>
        <p className="whitespace-pre-line font-semibold">{p.mensagem}</p>
        <p className="text-lg font-extrabold">Valor oferecido: <span className="text-sol">{p.valor != null ? reais(p.valor) : "a combinar"}</span></p>

        {recebida && p.status === "pendente" && (
          <div className="flex gap-2 pt-2">
            <form action={responderProposta}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="aceitar" value="1" />
              <button className="pill pill-sm pw">Aceitar e conversar</button>
            </form>
            <form action={responderProposta}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="aceitar" value="0" />
              <button className="pill pill-sm po">Recusar</button>
            </form>
          </div>
        )}
        {!recebida && p.status === "pendente" && <p className="text-sm font-bold">Aguardando {p.outro_nome} responder. O chat abre se a proposta for aceita.</p>}
        {!recebida && p.status === "recusada" && <p className="text-sm font-bold">{p.outro_nome} recusou esta proposta.</p>}
      </div>

      {p.status === "aceita" && (
        <Chat conexaoId={id} eu={user.id} nome={p.outro_nome} iniciais={(mensagens ?? []).reverse()} ativo={p.ativa} tinhaNaoLidas={p.nao_lidas > 0} proposta />
      )}
      {p.status === "encerrada" && <p className="glass p-4 text-center text-sm font-bold">Esta proposta foi encerrada.</p>}

      <p className="text-center text-xs font-semibold opacity-90">
        O site só faz a ponte. Nunca pague para trabalhar e nunca envie senha, documentos ou fotos íntimas. Se algo te incomodar, bloqueie ou denuncie.
      </p>
      <div className="flex flex-col items-center gap-3">
        {(p.status === "aceita" || p.status === "pendente") && (
          <form action={encerrarProposta}>
            <input type="hidden" name="id" value={p.id} />
            <button className="text-xs font-bold underline">Encerrar proposta</button>
          </form>
        )}
        <BloquearDenunciar alvoId={p.outro_id} nome={p.outro_nome} propostaId={p.id} logado volta={`/propostas/${id}`} depoisDeBloquear="/propostas" />
      </div>
    </div>
  );
}
