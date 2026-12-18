"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { desbloquear, pedirConversa, responderPedido, seguir } from "@/app/social-actions";
import type { Social } from "@/lib/social";

// Seguir + pedir para conversar, na página pública de um perfil.
export function AcoesPerfil({
  perfilId,
  nome,
  social,
  logado,
  proprio,
  volta,
  vip = true,
}: {
  perfilId: string;
  nome: string;
  social: Social;
  logado: boolean;
  proprio: boolean;
  volta: string;
  vip?: boolean; // conversar no chat é do VIP
}) {
  const router = useRouter();
  const [sigo, setSigo] = useState(social.sigo);
  const [seguidores, setSeguidores] = useState(social.seguidores);
  const [conexao, setConexao] = useState(social.conexao);
  const [erro, setErro] = useState<string>();
  const [pendente, start] = useTransition();

  const entrar = () => router.push(`/entrar?volta=${encodeURIComponent(volta)}`);

  function clicarSeguir() {
    if (!logado) return entrar();
    const antes = { sigo, seguidores };
    setSigo(!sigo);
    setSeguidores(seguidores + (sigo ? -1 : 1));
    setErro(undefined);
    start(async () => {
      const r = await seguir(perfilId);
      if (r.erro) {
        setSigo(antes.sigo);
        setSeguidores(antes.seguidores);
        setErro(r.erro);
      }
    });
  }

  function pedir() {
    if (!logado) return entrar();
    setErro(undefined);
    start(async () => {
      const r = await pedirConversa(perfilId);
      if (r.erro) return setErro(r.erro);
      setConexao(r.estado ?? "enviado");
      if (r.estado === "aceita") router.refresh();
    });
  }

  function aceitar() {
    if (!social.conexao_id) return;
    start(async () => {
      const r = await responderPedido(social.conexao_id!, true);
      if (r.erro) return setErro(r.erro);
      router.push(`/conversas/${social.conexao_id}`);
    });
  }

  function tirarBloqueio() {
    start(async () => {
      const r = await desbloquear(perfilId);
      if (r.erro) return setErro(r.erro);
      setConexao(null);
      router.refresh();
    });
  }

  if (proprio) {
    return (
      <p className="mt-4 text-sm font-bold">
        {seguidores} {seguidores === 1 ? "seguidor" : "seguidores"} no Estilo SSA
      </p>
    );
  }

  let botaoConversa: React.ReactNode;
  if (logado && !vip && conexao !== "aceita" && conexao !== "bloqueei" && conexao !== "fechado") {
    botaoConversa = (
      <Link href="/vip" className="pill py flex-1">
        {conexao === "recebido" ? `💬 ${nome} quer conversar · Aceitar com o VIP` : "💬 Conversar é do VIP"}
      </Link>
    );
  } else if (conexao === "aceita" && social.conexao_id) {
    botaoConversa = <Link href={`/conversas/${social.conexao_id}`} className="pill py flex-1">💬 Abrir conversa</Link>;
  } else if (conexao === "aceita") {
    botaoConversa = <Link href="/conversas" className="pill py flex-1">💬 Abrir conversa</Link>;
  } else if (conexao === "enviado") {
    botaoConversa = <span className="pill po flex-1 opacity-80">Pedido enviado ✓</span>;
  } else if (conexao === "recebido") {
    botaoConversa = (
      <button type="button" onClick={aceitar} disabled={pendente} className="pill py flex-1 disabled:opacity-60">
        {nome} quer conversar · Aceitar
      </button>
    );
  } else if (conexao === "fechado") {
    botaoConversa = <span className="pill po flex-1 opacity-70">Não recebe pedidos</span>;
  } else if (conexao === "bloqueei") {
    botaoConversa = (
      <button type="button" onClick={tirarBloqueio} disabled={pendente} className="pill po flex-1 disabled:opacity-60">
        Bloqueado · Desbloquear
      </button>
    );
  } else {
    botaoConversa = (
      <button type="button" onClick={pedir} disabled={pendente} className="pill py flex-1 disabled:opacity-60">
        💬 Pedir para conversar
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-col gap-3 sm:flex-row">
        {conexao !== "bloqueei" && (
          <button
            type="button"
            onClick={clicarSeguir}
            disabled={pendente}
            className={`pill flex-1 ${sigo ? "po" : "pk"} disabled:opacity-60`}
          >
            {sigo ? "Seguindo ✓" : "+ Seguir"} · {seguidores}
          </button>
        )}
        {botaoConversa}
      </div>
      {conexao === null && logado && !social.eu_aprovado && (
        <p className="text-xs font-semibold">
          Para conversar, você precisa de um perfil aprovado. <Link href="/perfil" className="underline">Criar meu perfil</Link>
        </p>
      )}
      {conexao === "enviado" && (
        <p className="text-xs font-semibold">Se {nome} aceitar, a conversa aparece em Papo.</p>
      )}
      {erro && <p className="text-sm font-bold">{erro}</p>}
    </div>
  );
}
