"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { desbloquear, responderPedido } from "@/app/social-actions";

export function BotoesPedido({ conexaoId, vip = true }: { conexaoId: string; vip?: boolean }) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [pendente, start] = useTransition();

  function responder(aceitar: boolean) {
    setErro(undefined);
    start(async () => {
      const r = await responderPedido(conexaoId, aceitar);
      if (r.erro) return setErro(r.erro);
      if (aceitar) router.push(`/conversas/${conexaoId}`);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        {vip ? (
          <button type="button" disabled={pendente} onClick={() => responder(true)} className="pill pill-sm py disabled:opacity-60">
            Aceitar
          </button>
        ) : (
          <Link href="/vip" className="pill pill-sm py">Aceitar com o VIP</Link>
        )}
        <button type="button" disabled={pendente} onClick={() => responder(false)} className="pill pill-sm po disabled:opacity-60">
          Recusar
        </button>
      </div>
      {erro && <span className="text-xs font-bold">{erro}</span>}
    </div>
  );
}

export function BotaoDesbloquear({ userId }: { userId: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [pendente, start] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          start(async () => {
            const r = await desbloquear(userId);
            if (r.erro) setErro(r.erro);
            else router.refresh();
          })
        }
        className="pill pill-sm po disabled:opacity-60"
      >
        Desbloquear
      </button>
      {erro && <span className="text-xs font-bold">{erro}</span>}
    </div>
  );
}
