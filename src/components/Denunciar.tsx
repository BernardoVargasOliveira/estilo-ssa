"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bloquear, denunciar } from "@/app/social-actions";
import { MOTIVOS, type Motivo } from "@/lib/social";

// Links "Bloquear" e "Denunciar" com o formulário de denúncia.
export function BloquearDenunciar({
  alvoId,
  nome,
  conexaoId,
  propostaId,
  logado,
  volta,
  depoisDeBloquear,
}: {
  alvoId: string;
  nome: string;
  conexaoId?: string;
  propostaId?: string;
  logado: boolean;
  volta: string;
  depoisDeBloquear?: string;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState<"denunciar" | "bloquear">();
  const [motivo, setMotivo] = useState<Motivo | "">("");
  const [detalhe, setDetalhe] = useState("");
  const [tambem, setTambem] = useState(true);
  const [erro, setErro] = useState<string>();
  const [ok, setOk] = useState<string>();
  const [pendente, start] = useTransition();

  function abrir(qual: "denunciar" | "bloquear") {
    if (!logado) return router.push(`/entrar?volta=${encodeURIComponent(volta)}`);
    setErro(undefined);
    setOk(undefined);
    setAberto(aberto === qual ? undefined : qual);
  }

  function enviarDenuncia(e: React.FormEvent) {
    e.preventDefault();
    if (!motivo) return setErro("Escolha um motivo.");
    start(async () => {
      const r = await denunciar({ denunciado: alvoId, motivo, detalhe, conexao: conexaoId, proposta: propostaId, bloquearTambem: tambem });
      if (r.erro) return setErro(r.erro);
      setOk("Denúncia enviada. Obrigado! Nossa equipe vai analisar.");
      setAberto(undefined);
      if (tambem) {
        if (depoisDeBloquear) router.push(depoisDeBloquear);
        else router.refresh();
      }
    });
  }

  function confirmarBloqueio() {
    start(async () => {
      const r = await bloquear(alvoId);
      if (r.erro) return setErro(r.erro);
      setOk(`${nome} foi bloqueado(a). Vocês não podem mais conversar.`);
      setAberto(undefined);
      if (depoisDeBloquear) router.push(depoisDeBloquear);
      else router.refresh();
    });
  }

  return (
    <div className="text-center text-xs font-semibold">
      <div className="flex justify-center gap-4">
        <button type="button" onClick={() => abrir("bloquear")} className="underline">Bloquear</button>
        <button type="button" onClick={() => abrir("denunciar")} className="underline">Denunciar</button>
      </div>

      {aberto === "bloquear" && (
        <div className="glass mx-auto mt-3 max-w-md space-y-3 p-4 text-left text-sm">
          <p>
            Bloquear <b>{nome}</b>? A conversa entre vocês fecha, ninguém segue ninguém e não chegam mais pedidos. Você pode
            desbloquear depois em Papo.
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={pendente} onClick={confirmarBloqueio} className="pill pill-sm pw disabled:opacity-60">
              {pendente ? "Bloqueando…" : "Sim, bloquear"}
            </button>
            <button type="button" onClick={() => setAberto(undefined)} className="pill pill-sm po">Cancelar</button>
          </div>
        </div>
      )}

      {aberto === "denunciar" && (
        <form onSubmit={enviarDenuncia} className="glass mx-auto mt-3 max-w-md space-y-3 p-4 text-left text-sm">
          <p className="disp text-2xl">Denunciar {nome}</p>
          <label className="lbl">
            Motivo
            <select value={motivo} onChange={(e) => setMotivo(e.target.value as Motivo)} className="inp mt-1" required>
              <option value="" disabled>Escolha</option>
              {Object.entries(MOTIVOS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <label className="lbl">
            O que aconteceu? (opcional)
            <textarea value={detalhe} onChange={(e) => setDetalhe(e.target.value)} maxLength={500} rows={3} className="inp mt-1" />
          </label>
          {(conexaoId || propostaId) && (
            <p className="text-xs">As últimas mensagens desta conversa vão junto para a equipe analisar.</p>
          )}
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={tambem} onChange={(e) => setTambem(e.target.checked)} />
            Também bloquear {nome}
          </label>
          <div className="flex gap-2">
            <button disabled={pendente} className="pill pill-sm pw disabled:opacity-60">{pendente ? "Enviando…" : "Enviar denúncia"}</button>
            <button type="button" onClick={() => setAberto(undefined)} className="pill pill-sm po">Cancelar</button>
          </div>
        </form>
      )}

      {erro && <p className="mt-2 font-bold">{erro}</p>}
      {ok && <p className="mt-2 font-bold">{ok}</p>}
    </div>
  );
}
