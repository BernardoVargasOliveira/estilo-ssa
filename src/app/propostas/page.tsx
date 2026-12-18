import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { Avatar } from "@/components/Avatar";
import { quando } from "@/lib/social";
import { reais, TIPOS_PARCEIRO, type Proposta } from "@/lib/marcas";

export const metadata = { title: "Propostas · Estilo SSA" };

const STATUS = { pendente: "Aguardando resposta", aceita: "Aceita", recusada: "Recusada", encerrada: "Encerrada" } as const;

export default async function Propostas() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/propostas");

  const { data, error } = await rpcLista<Proposta>(supabase, "minhas_propostas");
  const lista = data ?? [];
  const recebidas = lista.filter((p) => p.lado === "recebida");
  const { data: destaques } = recebidas.length ? await rpcLista<{ user_id: string; plano: string }>(supabase, "parceiros_destaque") : { data: [] };
  const comSelo = new Set((destaques ?? []).filter((d) => d.plano !== "promoter_pro").map((d) => d.user_id));
  const enviadas = lista.filter((p) => p.lado === "enviada");

  const linha = (p: Proposta) => (
    <li key={p.id}>
      <Link href={`/propostas/${p.id}`} className="glass rk flex items-center gap-3 p-3">
        <Avatar url={p.capa ? urlFoto(p.capa) : undefined} alt={p.outro_nome} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-extrabold">{p.outro_nome}</span>
            {p.outro_tipo && <span className="stk stk-w text-[10px]">{TIPOS_PARCEIRO[p.outro_tipo].nome}</span>}
            {comSelo.has(p.outro_id) && <span className="stk stk-v text-[10px]">Marca parceira</span>}
          </div>
          <div className="truncate text-sm font-semibold">{p.titulo}{p.valor != null && ` · ${reais(p.valor)}`}</div>
          <div className="truncate text-xs opacity-85">{p.ultima_texto ?? STATUS[p.status]}</div>
        </div>
        <div className="text-right text-xs font-bold">
          <div>{quando(p.ultima_em)}</div>
          {p.nao_lidas > 0 && <span className="badge mt-1">{p.status === "pendente" ? "nova" : p.nao_lidas}</span>}
        </div>
      </Link>
    </li>
  );

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <h1 className="disp glow text-7xl">Propostas</h1>
      {error && <p className="glass p-4 text-sm font-bold">Erro ao carregar: {error.message}</p>}

      {(recebidas.length > 0 || !enviadas.length) && (
        <section className="space-y-3">
          <h2 className="disp text-3xl">Recebidas de marcas</h2>
          {recebidas.length ? <ul className="space-y-2">{recebidas.map(linha)}</ul> : (
            <p className="glass p-4 text-sm font-semibold">
              Nenhuma proposta ainda. Membros VIP com mídia kit preenchido aparecem para marcas e promoters aprovados.{" "}
              <Link href="/perfil#midia-kit" className="underline">Preencher meu mídia kit</Link>
            </p>
          )}
        </section>
      )}

      {enviadas.length > 0 && (
        <section className="space-y-3">
          <h2 className="disp text-3xl">Enviadas</h2>
          <ul className="space-y-2">{enviadas.map(linha)}</ul>
        </section>
      )}
    </div>
  );
}
