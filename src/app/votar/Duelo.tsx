"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { FotoCard } from "@/components/FotoCard";
import { votar } from "./actions";

type Lado = { id: string; nome: string; instagram: string; bairro: string; rating: number; rotulo: string; foto?: string };

const META = 10;
const SIMBOLOS = ["✦", "★", "♥", "✿", "●"];
const CORES = ["#ffe14d", "#ffffff", "#5ce1ff", "#b8ff5c"];

function confete(x: number, y: number) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 18; i++) {
    const e = document.createElement("span");
    e.className = "confete";
    e.textContent = SIMBOLOS[i % SIMBOLOS.length];
    e.style.left = `${x + (Math.random() - 0.5) * 200}px`;
    e.style.top = `${y + (Math.random() - 0.5) * 80}px`;
    e.style.color = CORES[i % CORES.length];
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 1050);
  }
}

// Mesmo cálculo do banco (Elo, K = 32), só para mostrar os pontos na animação.
const ganho = (v: number, p: number) => Math.max(1, Math.round(32 * (1 - 1 / (1 + 10 ** ((p - v) / 400)))));

export function Duelo({
  a,
  b,
  logado,
  proximo,
  votosHoje,
  limite,
}: {
  a: Lado;
  b: Lado;
  logado: boolean;
  proximo: string;
  votosHoje: number;
  limite: number | null;
}) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [vencedor, setVencedor] = useState<number>();
  const [pendente, start] = useTransition();
  const botoes = useRef<(HTMLButtonElement | null)[]>([]);
  const lados = [a, b];

  const escolher = useCallback(
    (i: number, x?: number, y?: number) => {
      if (pendente || vencedor !== undefined) return;
      if (!logado) {
        router.push(`/entrar?volta=${encodeURIComponent(proximo)}`);
        return;
      }
      const v = i === 0 ? a : b;
      const p = i === 0 ? b : a;
      setVencedor(i);
      if (x === undefined || y === undefined) {
        const r = botoes.current[i]?.getBoundingClientRect();
        x = r ? r.left + r.width / 2 : window.innerWidth / 2;
        y = r ? r.top + r.height / 2 : window.innerHeight / 2;
      }
      confete(x, y);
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
    },
    [a, b, logado, pendente, proximo, router, vencedor],
  );

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement as HTMLElement)?.tagName ?? "")) return;
      if (e.key === "ArrowLeft") escolher(0);
      if (e.key === "ArrowRight") escolher(1);
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [escolher]);

  const feitos = votosHoje + (vencedor !== undefined ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="relative grid grid-cols-2 gap-3 sm:gap-6">
        <div className="vs disp">VS</div>
        {lados.map((x, i) => {
          const outro = lados[1 - i];
          const estado = vencedor === undefined ? "" : vencedor === i ? "win" : "lose";
          return (
            <button
              key={x.id}
              ref={(el) => {
                botoes.current[i] = el;
              }}
              disabled={pendente}
              onClick={(e) => escolher(i, e.clientX, e.clientY)}
              className={`card aspect-[3/4] ${i ? "r" : ""} ${estado}`}
            >
              <FotoCard url={x.foto} alt={x.nome} sizes="50vw" />
              <span className={`stk stk-w absolute top-3 text-xs ${i ? "right-3" : "left-3"}`}>{x.rotulo}</span>
              {vencedor === i && <div className="pts disp">+{ganho(x.rating, outro.rating)}</div>}
              <div className="nm">
                <div className="disp text-3xl sm:text-5xl">{x.nome}</div>
                <div className="text-xs font-semibold">@{x.instagram} · {x.bairro}</div>
              </div>
            </button>
          );
        })}
      </div>
      {erro && (
        <p className="text-center text-sm font-bold">
          {erro} {erro.includes("VIP") && <a href="/vip" className="underline">Ver o VIP</a>}
        </p>
      )}
      {logado && (
        <div className="glass mx-auto max-w-md p-4">
          <div className="flex justify-between text-xs font-extrabold uppercase tracking-widest">
            <span>Meta: {META - (feitos % META)} para a próxima</span>
            <span>{limite ? `${feitos} de ${limite} hoje` : `${feitos} hoje · VIP sem limite`}</span>
          </div>
          <div className="bar mt-2">
            <i style={{ width: `${((feitos % META) / META) * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
