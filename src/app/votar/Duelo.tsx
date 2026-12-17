"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { votar } from "./actions";

type Lado = { id: string; nome: string; instagram: string; bairro: string; foto?: string };

export function Duelo({ a, b, logado, proximo }: { a: Lado; b: Lado; logado: boolean; proximo: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [pendente, start] = useTransition();

  function escolher(v: Lado, p: Lado) {
    if (!logado) {
      router.push(`/entrar?volta=${encodeURIComponent(proximo)}`);
      return;
    }
    start(async () => {
      const r = await votar(v.id, p.id);
      if (r.erro) setErro(r.erro);
      else {
        setErro(undefined);
        router.push(proximo);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {[a, b].map((x, i) => (
          <button
            key={x.id}
            disabled={pendente}
            onClick={() => escolher(x, i === 0 ? b : a)}
            className="group overflow-hidden rounded-2xl border border-neutral-800 text-left transition hover:border-amber-400 disabled:opacity-60"
          >
            <div className="relative aspect-[3/4] bg-neutral-900">
              {x.foto && <Image src={x.foto} alt={x.nome} fill sizes="50vw" className="object-cover" />}
            </div>
            <div className="p-3">
              <div className="font-semibold">{x.nome}</div>
              <div className="text-xs text-neutral-400">@{x.instagram} · {x.bairro}</div>
            </div>
          </button>
        ))}
      </div>
      <p className="text-center text-sm text-neutral-400">Toque em quem tem mais estilo.</p>
      {erro && <p className="text-center text-sm text-red-400">{erro}</p>}
    </div>
  );
}
