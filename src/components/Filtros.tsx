import Link from "next/link";
import { BAIRROS, CATEGORIAS, type ChaveCategoria } from "@/lib/constantes";

export function Filtros({ base, c, b }: { base: string; c: ChaveCategoria; b?: string }) {
  const url = (cat: string, bairro?: string) => {
    const q = new URLSearchParams({ c: cat });
    if (bairro) q.set("b", bairro);
    return `${base}?${q}`;
  };
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(Object.keys(CATEGORIAS) as ChaveCategoria[]).map((k) => (
          <Link
            key={k}
            href={url(k, b)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              k === c ? "bg-amber-400 text-neutral-950" : "border border-neutral-700"
            }`}
          >
            {CATEGORIAS[k].label}
          </Link>
        ))}
      </div>
      <form action={base} className="flex gap-2 text-sm">
        <input type="hidden" name="c" value={c} />
        <select name="b" defaultValue={b ?? ""} className="rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5">
          <option value="">Salvador toda</option>
          {BAIRROS.map((x) => (
            <option key={x} value={x}>{x}</option>
          ))}
        </select>
        <button className="rounded-lg border border-neutral-700 px-3 py-1.5">Filtrar</button>
      </form>
    </div>
  );
}
