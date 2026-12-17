import Link from "next/link";
import { FotoCard } from "./FotoCard";
import type { Perfil } from "@/lib/tipos";

const MEDALHA = ["bg-sol", "bg-white", "bg-[#ffb37a]"];

export function Podio({ perfis, foto }: { perfis: Perfil[]; foto: (p: Perfil) => string | undefined }) {
  return (
    <div className="grid grid-cols-3 items-end gap-3 sm:gap-5">
      {[1, 0, 2].map((i) => {
        const p = perfis[i];
        if (!p) return <div key={i} />;
        return (
          <Link
            key={p.id}
            href={`/p/${p.instagram}`}
            className={`card ${i === 0 ? "aspect-[3/4.5]" : "aspect-[3/4]"} ${i === 2 ? "r" : ""}`}
          >
            <FotoCard url={foto(p)} alt={p.nome} sizes="33vw" />
            <div className={`medal disp absolute left-3 top-3 text-2xl text-rosa ${MEDALHA[i]}`}>{i + 1}</div>
            {i === 0 && <span className="stk absolute right-3 top-4 text-xs">Líder</span>}
            <div className="nm">
              <div className="disp text-2xl sm:text-4xl">{p.nome}</div>
              <div className="text-xs font-semibold">{p.bairro} · {p.rating} pts</div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
