import Link from "next/link";
import { BAIRROS, CATEGORIAS, type ChaveCategoria } from "@/lib/constantes";

export function Filtros({ base, c, b, bairroBloqueado }: { base: string; c: ChaveCategoria; b?: string; bairroBloqueado?: boolean }) {
  const url = (cat: string, bairro?: string) => {
    const q = new URLSearchParams({ c: cat });
    if (bairro) q.set("b", bairro);
    return `${base}?${q}`;
  };
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {(Object.keys(CATEGORIAS) as ChaveCategoria[]).map((k) => (
        <Link key={k} href={url(k, b)} className={`chip ${k === c ? "chip-on" : "chip-off"}`}>
          {CATEGORIAS[k].label}
        </Link>
      ))}
      {bairroBloqueado ? (
        <Link href="/vip" className="chip chip-off">Filtrar por bairro · VIP</Link>
      ) : (
      <form action={base} className="flex gap-2">
        <input type="hidden" name="c" value={c} />
        <select name="b" defaultValue={b ?? ""} className="chip chip-off">
          <option value="">Salvador toda</option>
          {BAIRROS.map((x) => (
            <option key={x} value={x}>{x}</option>
          ))}
        </select>
        <button className="chip chip-off">Filtrar</button>
      </form>
      )}
    </div>
  );
}
