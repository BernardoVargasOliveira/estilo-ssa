import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { Avatar } from "@/components/Avatar";
import { quando, type Conversa } from "@/lib/social";
import { BotoesPedido, BotaoDesbloquear } from "./Botoes";
import { meuVip } from "@/lib/vip";

const ABAS = { conversas: "Conversas", pedidos: "Pedidos", seguindo: "Seguindo", bloqueados: "Bloqueados" } as const;
type Aba = keyof typeof ABAS;

export const metadata = { title: "Papo · Estilo SSA" };

export default async function Conversas({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba: abaParam } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/conversas");

  const [{ data: lista, error }, vip] = await Promise.all([rpcLista<Conversa>(supabase, "minhas_conversas"), meuVip(supabase, true)]);
  const todas = lista ?? [];
  const conversas = todas.filter((c) => c.tipo === "conversa");
  const recebidos = todas.filter((c) => c.tipo === "recebido");
  const enviados = todas.filter((c) => c.tipo === "enviado");
  const aba: Aba = abaParam && abaParam in ABAS ? (abaParam as Aba) : recebidos.length && !conversas.length ? "pedidos" : "conversas";

  const [{ data: perfil }, seguindo, bloqueados] = await Promise.all([
    supabase.from("profiles").select("status").eq("id", user.id).maybeSingle<{ status: string }>(),
    aba === "seguindo"
      ? rpcLista<{ id: string; nome: string; instagram: string; bairro: string; capa: string | null }>(supabase, "quem_sigo")
      : Promise.resolve({ data: null }),
    aba === "bloqueados"
      ? rpcLista<{ id: string; nome: string; instagram: string | null }>(supabase, "meus_bloqueados")
      : Promise.resolve({ data: null }),
  ]);

  const { data: props } = await rpcLista<{ nao_lidas: number; ativa: boolean; status: string }>(supabase, "minhas_propostas");
  const propostasNovas = (props ?? []).reduce((t, x) => t + (x.ativa || x.status === "pendente" ? x.nao_lidas : 0), 0);

  const contagem: Partial<Record<Aba, number>> = {
    conversas: conversas.reduce((s, c) => s + (c.outro_ativo ? c.nao_lidas : 0), 0),
    pedidos: recebidos.length,
  };

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <h1 className="disp glow text-7xl">Papo</h1>

      {error && <p className="glass p-4 text-sm font-bold">Erro ao carregar: {error.message}</p>}

      {!vip.ativo && (
        <Link href="/vip" className="glass block p-4 text-sm font-semibold">
          <span className="stk stk-v mr-2">Só VIP</span>
          No grátis você vê quem te chamou, mas pedir conversa, aceitar e mandar mensagens é do VIP. <span className="underline">Ver o VIP →</span>
        </Link>
      )}

      {!!props?.length && (
        <Link href="/propostas" className="glass rk flex items-center gap-3 p-4">
          <span className="disp flex-1 text-3xl">Propostas de marcas</span>
          {propostasNovas > 0 && <span className="badge">{propostasNovas}</span>}
          <span className="font-extrabold">→</span>
        </Link>
      )}

      {perfil?.status !== "aprovado" && (
        <p className="glass p-4 text-sm font-semibold">
          Você pode curtir looks e seguir perfis. Para pedir ou aceitar conversas, crie seu perfil e espere a aprovação.{" "}
          <Link href="/perfil" className="underline">Meu perfil</Link>
        </p>
      )}

      <nav className="flex flex-wrap gap-2">
        {(Object.keys(ABAS) as Aba[]).map((k) => (
          <Link key={k} href={`/conversas?aba=${k}`} className={`chip ${k === aba ? "chip-on" : "chip-off"}`}>
            {ABAS[k]}
            {!!contagem[k] && <span className="badge ml-2">{contagem[k]}</span>}
          </Link>
        ))}
      </nav>

      {aba === "conversas" && (
        <section className="space-y-2">
          {!conversas.length && (
            <Vazio>
              Nenhuma conversa ainda. Abra o perfil de alguém e toque em <b>Pedir para conversar</b>. Quando a pessoa aceitar, o papo aparece aqui.
            </Vazio>
          )}
          {conversas.map((c) => (
            <Link key={c.id} href={`/conversas/${c.id}`} className="glass rk flex items-center gap-3 p-3">
              <Avatar url={c.capa ? urlFoto(c.capa) : undefined} alt={c.nome} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-lg font-extrabold">{c.nome}</span>
                  <span className="flex-none text-xs font-semibold">{quando(c.ultima_em)}</span>
                </div>
                <div className={`truncate text-sm ${c.nao_lidas ? "font-extrabold" : "font-semibold opacity-85"}`}>
                  {!c.outro_ativo
                    ? "Conversa fechada"
                    : c.ultima_texto
                      ? `${c.ultima_minha ? "Você: " : ""}${c.ultima_texto}`
                      : "Vocês se conectaram! Mande um oi 👋"}
                </div>
              </div>
              {c.outro_ativo && c.nao_lidas > 0 && <span className="badge">{c.nao_lidas}</span>}
            </Link>
          ))}
        </section>
      )}

      {aba === "pedidos" && (
        <section className="space-y-6">
          <div className="space-y-2">
            <h2 className="disp text-3xl">Querem conversar com você</h2>
            {!recebidos.length && <Vazio>Nenhum pedido novo.</Vazio>}
            {recebidos.map((c) => (
              <div key={c.id} className="glass flex flex-wrap items-center gap-3 p-3">
                <Link href={`/p/${c.instagram}`} className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:flex-1">
                  <Avatar url={c.capa ? urlFoto(c.capa) : undefined} alt={c.nome} size={56} />
                  <div className="min-w-0">
                    <div className="truncate text-lg font-extrabold">{c.nome}</div>
                    <div className="text-xs font-semibold">@{c.instagram} · ver perfil</div>
                  </div>
                </Link>
                <BotoesPedido conexaoId={c.id} vip={vip.ativo} />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h2 className="disp text-3xl">Pedidos que você enviou</h2>
            {!enviados.length && <Vazio>Nenhum pedido esperando resposta.</Vazio>}
            {enviados.map((c) => (
              <Link key={c.id} href={`/p/${c.instagram}`} className="glass rk flex items-center gap-3 p-3">
                <Avatar url={c.capa ? urlFoto(c.capa) : undefined} alt={c.nome} />
                <span className="flex-1 truncate font-extrabold">{c.nome}</span>
                <span className="text-xs font-semibold">Aguardando</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {aba === "seguindo" && (
        <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {!seguindo.data?.length && <Vazio>Você ainda não segue ninguém. Toque em <b>+ Seguir</b> no perfil de quem você curte.</Vazio>}
          {seguindo.data?.map((p) => (
            <Link key={p.id} href={`/p/${p.instagram}`} className="glass rk flex items-center gap-3 p-3">
              <Avatar url={p.capa ? urlFoto(p.capa) : undefined} alt={p.nome} size={56} />
              <div className="min-w-0">
                <div className="truncate text-lg font-extrabold">{p.nome}</div>
                <div className="text-xs font-semibold">{p.bairro}</div>
              </div>
            </Link>
          ))}
        </section>
      )}

      {aba === "bloqueados" && (
        <section className="space-y-2">
          {!bloqueados.data?.length && <Vazio>Você não bloqueou ninguém.</Vazio>}
          {bloqueados.data?.map((p) => (
            <div key={p.id} className="glass flex items-center gap-3 p-3">
              <span className="flex-1 truncate font-extrabold">
                {p.nome} {p.instagram && <span className="text-xs font-semibold">@{p.instagram}</span>}
              </span>
              <BotaoDesbloquear userId={p.id} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="glass p-5 text-sm font-semibold">{children}</p>;
}
