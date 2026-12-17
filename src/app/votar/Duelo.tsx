"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FotoCard } from "@/components/FotoCard";
import { votar } from "./actions";

type Lado = { id: string; nome: string; instagram: string; bairro: string; foto?: string };

const SIMBOLOS = ["✦", "★", "♥", "✿", "●"];
const CORES = ["#ffe14d", "#ffffff", "#5ce1ff", "#b8ff5c"];

function confete(x: number, y: number) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 14; i++) {
    const e = document.createElement("span");
    e.className = "confete";
    e.textContent = SIMBOLOS[i % SIMBOLOS.length];
    e.style.left = `${x + (Math.random() - 0.5) * 160}px`;
    e.style.top = `${y + (Math.random() - 0.5) * 60}px`;
    e.style.color = CORES[i % CORES.length];
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 950);
  }
}

export function Duelo({ a, b, logado, proximo }: { a: Lado; b: Lado; logado: boolean; proximo: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [vencedor, setVencedor] = useState<string>();
  const [pendente, start] = useTransition();

  function escolher(e: React.MouseEvent, v: Lado, p: Lado) {
    if (!logado) {
      router.push(`/entrar?volta=${encodeURIComponent(proximo)}`);
      return;
    }
    setVencedor(v.id);
    confete(e.clientX, e.clientY);
    start(async () => {
      const r = await votar(v.id, p.id);
      if (r.erro) {
        setErro(r.erro);
        setVencedor(undefined);
      } else {
        router.push(proximo);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="relative grid grid-cols-2 gap-3 sm:gap-5">
        <div className="vs disp">VS</div>
        {[a, b].map((x, i) => (
          <button
            key={x.id}
            disabled={pendente}
            onClick={(e) => escolher(e, x, i === 0 ? b : a)}
            className={`card aspect-[3/4] ${i ? "r" : ""} ${vencedor === x.id ? "win" : ""}`}
          >
            <FotoCard url={x.foto} alt={x.nome} sizes="50vw" />
            <div className="nm">
              <div className="disp text-3xl sm:text-4xl">{x.nome}</div>
              <div className="text-xs font-semibold">@{x.instagram} · {x.bairro}</div>
            </div>
          </button>
        ))}
      </div>
      {erro && <p className="text-center text-sm font-bold">{erro}</p>}
    </div>
  );
}
