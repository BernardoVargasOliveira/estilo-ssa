import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { CATEGORIAS, lerCategoria, type ChaveCategoria } from "@/lib/constantes";
import { Avatar } from "@/components/Avatar";
import { Controles } from "./Controles";
import { meuVip } from "@/lib/vip";

export const metadata = { title: "Perto de mim · Estilo SSA" };

type Perto = {
  id: string;
  nome: string;
  instagram: string | null;
  bairro: string;
  categoria: string;
  capa: string | null;
  faixa: string;
  ordem: number;
};

export default async function PertoDeMim({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c: cParam } = await searchParams;
  const c = lerCategoria(cParam);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/perto");

  const [{ data: perfil }, { data: ligadoAte }] = await Promise.all([
    supabase.from("profiles").select("status").eq("id", user.id).maybeSingle<{ status: string }>(),
    supabase.rpc("minha_localizacao"),
  ]);
  const aprovado = perfil?.status === "aprovado";
  const vip = await meuVip(supabase, true);
  const ate = (ligadoAte as string | null) ?? null;

  const { data: lista, error } =
    aprovado && ate
      ? await rpcLista<Perto>(supabase, "perto_de_mim", { p_categoria: CATEGORIAS[c].valor })
      : { data: null, error: null };

  const grupos = new Map<string, Perto[]>();
  for (const p of lista ?? []) grupos.set(p.faixa, [...(grupos.get(p.faixa) ?? []), p]);

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <div>
        <h1 className="disp glow text-7xl">Perto de mim</h1>
        <p className="mt-2 font-semibold">Veja quem está com estilo aqui pertinho, só entre quem também quis aparecer.</p>
      </div>

      {!aprovado ? (
        <p className="glass p-5 text-sm font-semibold">
          Para usar Perto de mim, você precisa de um perfil aprovado. <Link href="/perfil" className="underline">Criar meu perfil</Link>
        </p>
      ) : (
        <Controles ligadoAte={ate} />
      )}

      {aprovado && ate && (
        <>
          <nav className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORIAS) as ChaveCategoria[]).map((k) => (
              <Link key={k} href={`/perto?c=${k}`} className={`chip ${k === c ? "chip-on" : "chip-off"}`}>
                {CATEGORIAS[k].label}
              </Link>
            ))}
          </nav>

          {error && <p className="glass p-4 text-sm font-bold">Erro ao carregar: {error.message}</p>}

          {!error && !lista?.length && (
            <p className="glass p-5 text-sm font-semibold">
              Ninguém por perto com a localização ligada agora. Volte mais tarde, ou chame a galera nos stories! 📣
            </p>
          )}

          {!vip.ativo && !!lista?.length && (
            <Link href="/vip" className="glass block p-4 text-sm font-semibold">
              Você vê quem está por perto. Para abrir o perfil e chamar no chat, <span className="underline">vire VIP</span>.
            </Link>
          )}

          {[...grupos.entries()].map(([faixa, pessoas]) => (
            <section key={faixa} className="space-y-2">
              <h2 className="disp text-3xl">
                <span className="stk">{faixa}</span>
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {pessoas.map((p) => {
                  const dentro = (
                    <>
                      <Avatar url={p.capa ? urlFoto(p.capa) : undefined} alt={p.nome} size={64} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-lg font-extrabold">{p.nome}</div>
                        <div className="text-xs font-semibold">{p.instagram ? `@${p.instagram} · ` : ""}{p.bairro}</div>
                      </div>
                    </>
                  );
                  // Grátis vê quem está perto, mas abrir o perfil e chamar no chat é do VIP
                  return p.instagram ? (
                    <Link key={p.id} href={`/p/${p.instagram}`} className="glass rk flex items-center gap-3 p-3">{dentro}</Link>
                  ) : (
                    <Link key={p.id} href="/vip" className="glass flex items-center gap-3 p-3">
                      {dentro}
                      <span className="stk stk-v shrink-0 text-xs">VIP</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
