import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS, lerCategoria } from "@/lib/constantes";
import { Filtros } from "@/components/Filtros";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";

export default async function Ranking({ searchParams }: { searchParams: Promise<{ c?: string; b?: string }> }) {
  const { c: cRaw, b } = await searchParams;
  const c = lerCategoria(cRaw);
  const supabase = await createClient();

  let q = supabase.from("profiles").select("*").eq("status", "aprovado").order("rating", { ascending: false }).limit(100);
  const cat = CATEGORIAS[c].valor;
  if (cat) q = q.eq("categoria", cat);
  if (b) q = q.eq("bairro", b);
  const { data: perfis } = await q.returns<Perfil[]>();

  const ids = (perfis ?? []).map((p) => p.id);
  const { data: fotos } = ids.length
    ? await supabase.from("fotos").select("*").in("profile_id", ids).order("criado_em").returns<Foto[]>()
    : { data: [] as Foto[] };
  const capa = new Map<string, string>();
  for (const f of fotos ?? []) if (!capa.has(f.profile_id)) capa.set(f.profile_id, f.caminho);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Ranking {CATEGORIAS[c].label}{b ? ` · ${b}` : " · Salvador"}</h1>
      <Filtros base="/ranking" c={c} b={b} />
      {!perfis?.length && <p className="text-neutral-400">Ainda não há perfis aprovados aqui.</p>}
      <ol className="divide-y divide-neutral-800">
        {perfis?.map((p, i) => (
          <li key={p.id}>
            <Link href={`/p/${p.instagram}`} className="flex items-center gap-4 py-3 hover:bg-neutral-900">
              <span className={`w-8 text-right text-lg font-black ${i < 3 ? "text-amber-400" : "text-neutral-500"}`}>{i + 1}</span>
              <div className="relative h-14 w-14 overflow-hidden rounded-full bg-neutral-800">
                {capa.get(p.id) && <Image src={urlFoto(capa.get(p.id)!)} alt={p.nome} fill sizes="56px" className="object-cover" />}
              </div>
              <div className="flex-1">
                <div className="font-semibold">{p.nome}</div>
                <div className="text-sm text-neutral-400">@{p.instagram} · {p.bairro}</div>
              </div>
              <span className="text-sm tabular-nums text-neutral-400">{p.rating} pts</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
