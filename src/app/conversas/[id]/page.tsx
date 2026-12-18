import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { Avatar } from "@/components/Avatar";
import { BloquearDenunciar } from "@/components/Denunciar";
import type { Conversa, Mensagem } from "@/lib/social";
import { Chat } from "./Chat";
import { meuVip } from "@/lib/vip";

export const metadata = { title: "Conversa · Estilo SSA" };

export default async function PaginaConversa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?volta=/conversas/${id}`);

  const { data: lista } = await rpcLista<Conversa>(supabase, "minhas_conversas");
  const c = lista?.find((x) => x.id === id && x.tipo === "conversa");

  if (!c) {
    return (
      <div className="wrap max-w-2xl space-y-4 py-10 text-center">
        <h1 className="disp glow text-5xl">Conversa indisponível</h1>
        <p className="font-semibold">Ela pode ter sido fechada por um bloqueio, ou o pedido ainda não foi aceito.</p>
        <Link href="/conversas" className="pill pw">Voltar para Papo</Link>
      </div>
    );
  }

  const { data: mensagens, error } = await supabase
    .from("mensagens")
    .select("*")
    .eq("conexao_id", id)
    .order("id", { ascending: false })
    .limit(100)
    .returns<Mensagem[]>();
  await supabase.rpc("marcar_lida", { p_conexao: id });

  return (
    <div className="wrap max-w-2xl space-y-4 py-6">
      <div className="flex items-center gap-3">
        <Link href="/conversas" className="pill pill-sm po" aria-label="Voltar">←</Link>
        <Link href={`/p/${c.instagram}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar url={c.capa ? urlFoto(c.capa) : undefined} alt={c.nome} size={52} />
          <div className="min-w-0">
            <div className="disp truncate text-4xl">{c.nome}</div>
            <div className="text-xs font-semibold">@{c.instagram} · ver perfil</div>
          </div>
        </Link>
      </div>

      {error && <p className="glass p-4 text-sm font-bold">Erro ao carregar mensagens: {error.message}</p>}

      <Chat conexaoId={id} eu={user.id} nome={c.nome} iniciais={(mensagens ?? []).reverse()} ativo={c.outro_ativo} tinhaNaoLidas={c.nao_lidas > 0} podeEnviar={(await meuVip(supabase, true)).ativo} />

      <p className="text-center text-xs font-semibold opacity-90">
        Seja gentil. Nunca envie dinheiro, senhas ou documentos. Se algo te incomodar, bloqueie ou denuncie.
      </p>
      <BloquearDenunciar
        alvoId={c.outro_id}
        nome={c.nome}
        conexaoId={id}
        logado
        volta={`/conversas/${id}`}
        depoisDeBloquear="/conversas"
      />
    </div>
  );
}
