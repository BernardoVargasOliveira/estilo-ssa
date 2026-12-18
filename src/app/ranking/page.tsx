import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS, lerCategoria } from "@/lib/constantes";
import { Filtros } from "@/components/Filtros";
import { Podio } from "@/components/Podio";
import { Avatar } from "@/components/Avatar";
import { capas } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import type { Perfil } from "@/lib/tipos";
import { meuVip, TOP_GRATIS } from "@/lib/vip";
import { meuParceiro } from "@/lib/marcas";
import { rpcLista } from "@/lib/dados";

export default async function Ranking({ searchParams }: { searchParams: Promise<{ c?: string; b?: string }> }) {
  const { c: cRaw, b: bRaw } = await searchParams;
  const c = lerCategoria(cRaw);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [vipAtual, parceiro] = await Promise.all([meuVip(supabase, !!user), user ? meuParceiro(supabase) : null]);
  // Marca ou promoter aprovado vê o ranking completo, como o VIP
  const vip = { ...vipAtual, ativo: vipAtual.ativo || parceiro?.status === "aprovado" };
  // Sem VIP: top 5 e sem filtro de bairro
  const b = vip.ativo ? bRaw : undefined;

  let q = supabase
    .from("profiles")
    .select("*", { count: "exact" })
    .eq("status", "aprovado")
    .order("rating", { ascending: false })
    .limit(vip.ativo ? 100 : TOP_GRATIS);
  const cat = CATEGORIAS[c].valor;
  if (cat) q = q.eq("categoria", cat);
  if (b) q = q.eq("bairro", b);
  const { data, count } = await q.returns<Perfil[]>();
  const perfis = data ?? [];
  const escondidos = vip.ativo ? 0 : Math.max(0, (count ?? 0) - perfis.length);
  const capa = await capas(supabase, perfis.map((p) => p.id));
  const foto = (p: Perfil) => (capa.get(p.id) ? urlFoto(capa.get(p.id)!) : undefined);
  const podio = perfis.slice(0, 3);
  // Marcas do plano Destaque: "oferecido por" no topo do ranking
  const { data: destaques } = await rpcLista<{ nome: string; instagram: string; plano: string }>(supabase, "parceiros_destaque");
  const patrocinio = (destaques ?? []).filter((d) => d.plano === "marca_destaque").slice(0, 3);
  const resto = perfis.slice(3);

  return (
    <div className="wrap max-w-4xl space-y-6 py-8">
      <div className="text-center">
        <h1 className="disp glow text-6xl sm:text-7xl">
          Ranking <span className="text-sol">{CATEGORIAS[c].label}</span>
        </h1>
        <p className="mt-2 text-xs font-bold uppercase tracking-[.25em]">{b ?? "Salvador toda"} · temporada de verão</p>
      </div>
      {!!patrocinio.length && (
        <p className="text-center text-xs font-bold uppercase tracking-widest">
          oferecido por{" "}
          {patrocinio.map((d, i) => (
            <span key={d.instagram}>
              {i > 0 && " · "}
              <a href={`https://instagram.com/${d.instagram}`} target="_blank" rel="noopener noreferrer" className="stk text-xs normal-case tracking-normal">{d.nome}</a>
            </span>
          ))}
        </p>
      )}
      <Filtros base="/ranking" c={c} b={b} bairroBloqueado={!vip.ativo} />
      {!vip.ativo && bRaw && (
        <p className="glass p-3 text-center text-sm font-bold">O ranking por bairro é do VIP. Mostrando Salvador toda.</p>
      )}
      {!perfis.length && <p className="text-center font-semibold">Ainda não há perfis aprovados aqui.</p>}

      {!!podio.length && <Podio perfis={podio} foto={foto} />}

      {!!resto.length && (
        <ol className="glass divide-y divide-white/20 p-2">
          {resto.map((p, i) => (
            <li key={p.id}>
              <Link href={`/p/${p.instagram}`} className="rk flex items-center gap-4 px-3 py-2.5">
                <span className="disp w-8 text-right text-3xl">{i + 4}</span>
                <Avatar url={foto(p)} alt={p.nome} />
                <div className="flex-1">
                  <div className="font-extrabold">{p.nome}</div>
                  <div className="text-xs font-semibold opacity-85">@{p.instagram} · {p.bairro}</div>
                </div>
                <span className="text-sm font-extrabold tabular-nums">{p.rating}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      {!vip.ativo && (
        <div className="glass p-6 text-center">
          <p className="disp text-4xl">
            {escondidos > 0 ? <>Mais {escondidos} {escondidos === 1 ? "perfil" : "perfis"} no ranking</> : <>Ranking completo e por bairro</>}
          </p>
          <p className="mt-2 text-sm font-semibold">
            Com o VIP você vê do {TOP_GRATIS + 1}º lugar em diante, filtra por bairro, vota sem limite e conversa no chat.
          </p>
          <Link href="/vip" className="pill pw mt-4">Ver o VIP →</Link>
        </div>
      )}
    </div>
  );
}
