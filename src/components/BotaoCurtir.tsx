"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { curtir } from "@/app/social-actions";

// Coração por cima da foto. Mostra o total e alterna curtir/descurtir.
export function BotaoCurtir({
  fotoId,
  total,
  curti,
  logado,
  volta,
  proprio = false,
}: {
  fotoId: string;
  total: number;
  curti: boolean;
  logado: boolean;
  volta: string;
  proprio?: boolean;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState({ total, curti });
  const [erro, setErro] = useState<string>();
  const [pulso, setPulso] = useState(0);
  const [, start] = useTransition();

  function clicar() {
    if (proprio) return;
    if (!logado) return router.push(`/entrar?volta=${encodeURIComponent(volta)}`);
    const antes = estado;
    const novo = { curti: !antes.curti, total: antes.total + (antes.curti ? -1 : 1) };
    setEstado(novo);
    if (novo.curti) setPulso((p) => p + 1);
    setErro(undefined);
    start(async () => {
      const r = await curtir(fotoId);
      if (r.erro) {
        setEstado(antes);
        setErro(r.erro);
      } else if (r.total !== undefined) setEstado({ curti: !!r.curti, total: r.total });
    });
  }

  return (
    <div className="absolute bottom-3 right-3 z-[6] flex flex-col items-end gap-1">
      {erro && <span className="max-w-44 rounded-lg bg-white px-2 py-1 text-xs font-bold text-rosa">{erro}</span>}
      <button
        type="button"
        onClick={clicar}
        aria-pressed={estado.curti}
        aria-label={estado.curti ? "Descurtir look" : "Curtir look"}
        className={`coracao ${estado.curti ? "on" : ""} ${proprio ? "cursor-default" : ""}`}
      >
        <span key={pulso} className={pulso ? "bate" : ""}>{estado.curti ? "♥" : "♡"}</span>
        <b>{estado.total}</b>
      </button>
    </div>
  );
}
