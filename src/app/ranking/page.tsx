import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS, lerCategoria } from "@/lib/constantes";
import { Filtros } from "@/components/Filtros";
import { FotoCard } from "@/components/FotoCard";
import { capas } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import type { Perfil } from "@/lib/tipos";

const MEDALHA = ["bg-sol", "bg-white", "bg-[#ffb37a]"];

export default async function Ranking({ searchParams }: { searchParams: Promise<{ c?: string; b?: string }> }) {
  const { c: cRaw, b } = await searchParams;
  const c = lerCategoria(cRaw);
  const supabase = await createClient();

  let q = supabase.from("profiles").select("*").eq("status", "aprovado").order("rating", { ascending: false }).limit(100);
  const cat = CATEGORIAS[c].valor;
  if (cat) q = q.eq("categoria", cat);
  if (b) q = q.eq("bairro", b);
  const { data } = await q.returns<Perfil[]>();
  const perfis = data ?? [];
  const capa = await capas(supabase, perfis.map((p) => p.id));
  const foto = (p: Perfil) => (capa.get(p.id) ? urlFoto(capa.get(p.id)!) : undefined);
  const podio = perfis.slice(0, 3);
  const resto = perfis.slice(3);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="disp glow text-6xl">
          Ranking <span className="text-sol">{CATEGORIAS[c].label}</span>
        </h1>
        <p className="mt-2 text-xs font-bold uppercase tracking-[.25em]">{b ?? "Salvador toda"}</p>
      </div>
      <Filtros base="/ranking" c={c} b={b} />
      {!perfis.length && <p className="text-center font-semibold">Ainda não há perfis aprovados aqui.</p>}

      {!!podio.length && (
        <div className="grid grid-cols-3 items-end gap-3">
          {[1, 0, 2].map((i) => {
            const p = podio[i];
            if (!p) return <div key={i} />;
            return (
              <Link key={p.id} href={`/p/${p.instagram}`} className={`card ${i === 0 ? "aspect-[3/4.4]" : "aspect-[3/4]"}`}>
                <FotoCard url={foto(p)} alt={p.nome} sizes="33vw" />
                <div className={`medal disp absolute left-2 top-2 text-2xl text-rosa ${MEDALHA[i]}`}>{i + 1}</div>
                <div className="nm">
                  <div className="disp text-2xl sm:text-3xl">{p.nome}</div>
                  <div className="text-xs font-semibold">{p.rating} pts</div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {!!resto.length && (
        <ol className="glass divide-y divide-white/20 p-2">
          {resto.map((p, i) => (
            <li key={p.id}>
              <Link href={`/p/${p.instagram}`} className="rk flex items-center gap-4 px-3 py-2.5">
                <span className="disp w-8 text-right text-3xl">{i + 4}</span>
                <div className="relative h-12 w-12 overflow-hidden rounded-full border-2 border-white">
                  {foto(p) ? (
                    <Image src={foto(p)!} alt={p.nome} fill sizes="48px" className="object-cover" />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-sol to-rosa" />
                  )}
                </div>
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
    </div>
  );
}
