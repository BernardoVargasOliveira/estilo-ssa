"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { desligarLocalizacao, ligarLocalizacao } from "./actions";

const DURACOES = [
  { h: 1, label: "1 hora" },
  { h: 3, label: "3 horas" },
  { h: 8, label: "8 horas" },
];

function pegarPosicao(): Promise<GeolocationPosition> {
  return new Promise((ok, falha) => {
    if (!("geolocation" in navigator)) return falha(new Error("Seu navegador não permite localização."));
    navigator.geolocation.getCurrentPosition(ok, falha, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
  });
}

function mensagemErro(e: unknown) {
  if (e && typeof e === "object" && "code" in e) {
    const code = (e as GeolocationPositionError).code;
    if (code === 1) return "Você não deu permissão de localização. Libere nas configurações do navegador e tente de novo.";
    if (code === 3) return "Demorou demais para achar sua localização. Tente de novo.";
    return "Não conseguimos achar sua localização agora.";
  }
  return e instanceof Error ? e.message : "Algo deu errado.";
}

// Botão de ligar (com aviso e escolha de tempo) ou de desligar.
export function Controles({ ligadoAte }: { ligadoAte: string | null }) {
  const router = useRouter();
  const [aceito, setAceito] = useState(false);
  const [horas, setHoras] = useState(3);
  const [erro, setErro] = useState<string>();
  const [pendente, start] = useTransition();

  function ligar() {
    setErro(undefined);
    start(async () => {
      try {
        const pos = await pegarPosicao();
        const r = await ligarLocalizacao(pos.coords.latitude, pos.coords.longitude, horas);
        if (r.erro) return setErro(r.erro);
        router.refresh();
      } catch (e) {
        setErro(mensagemErro(e));
      }
    });
  }

  function desligar() {
    setErro(undefined);
    start(async () => {
      const r = await desligarLocalizacao();
      if (r.erro) return setErro(r.erro);
      router.refresh();
    });
  }

  if (ligadoAte) {
    const ate = new Date(ligadoAte).toLocaleTimeString("pt-BR", { timeZone: "America/Bahia", hour: "2-digit", minute: "2-digit" });
    return (
      <div className="glass flex flex-wrap items-center gap-3 p-5">
        <div className="min-w-0 flex-1">
          <p className="lbl">📍 Sua localização está ligada</p>
          <p className="text-sm font-semibold">
            Quem também ligou vê você com distância aproximada. Desliga sozinha às {ate}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={ligar} disabled={pendente} className="pill pill-sm po disabled:opacity-60">
            Atualizar lugar
          </button>
          <button type="button" onClick={desligar} disabled={pendente} className="pill pill-sm pw disabled:opacity-60">
            Desligar agora
          </button>
        </div>
        {erro && <p className="w-full text-sm font-bold">{erro}</p>}
      </div>
    );
  }

  return (
    <div className="glass space-y-4 p-5">
      <p className="stk text-sm">Desligado</p>
      <ul className="list-disc space-y-1 pl-5 text-sm font-semibold">
        <li>Só aparece quem também ligou a localização, e você só vê os outros enquanto a sua estiver ligada.</li>
        <li>Ninguém vê seu endereço, mapa ou ponto exato: só o seu bairro do perfil e uma faixa de distância, como &quot;2 a 5 km&quot;.</li>
        <li>Guardamos só uma área de mais ou menos 1 km, que é apagada quando o tempo acaba ou quando você desliga.</li>
        <li>Quem você bloqueou, ou quem te bloqueou, nunca aparece para você nem te vê.</li>
      </ul>
      <div>
        <p className="lbl mb-2">Ficar visível por</p>
        <div className="flex flex-wrap gap-2">
          {DURACOES.map((d) => (
            <button
              key={d.h}
              type="button"
              onClick={() => setHoras(d.h)}
              className={`chip ${horas === d.h ? "chip-on" : "chip-off"}`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-start gap-3 text-sm font-semibold">
        <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} className="mt-1 h-5 w-5 flex-none" />
        <span>
          Concordo em compartilhar minha localização aproximada com outros perfis do Estilo SSA pelo tempo escolhido, como
          explicado acima e nos <a href="/termos" className="underline">Termos</a>.
        </span>
      </label>
      <button type="button" onClick={ligar} disabled={!aceito || pendente} className="pill py w-full disabled:opacity-50">
        {pendente ? "Procurando você..." : "📍 Ligar minha localização"}
      </button>
      {erro && <p className="text-sm font-bold">{erro}</p>}
    </div>
  );
}
