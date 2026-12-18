"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { quando, type Mensagem } from "@/lib/social";

const INTERVALO = 3000;

// Conversa: busca mensagens novas a cada 3 segundos enquanto a aba está aberta.
export function Chat({
  conexaoId,
  eu,
  nome,
  iniciais,
  ativo,
  tinhaNaoLidas,
  proposta = false,
  podeEnviar = true,
}: {
  conexaoId: string;
  eu: string;
  nome: string;
  iniciais: Mensagem[];
  ativo: boolean;
  tinhaNaoLidas: boolean;
  proposta?: boolean; // conversa de proposta de marca (outra tabela e outras funções)
  podeEnviar?: boolean; // no grátis dá para ler, mas mandar mensagem é do VIP
}) {
  const fonte = proposta
    ? { tabela: "mensagens_propostas", campo: "proposta_id", enviar: "enviar_mensagem_proposta", lida: "marcar_proposta_lida", arg: "p_proposta" }
    : { tabela: "mensagens", campo: "conexao_id", enviar: "enviar_mensagem", lida: "marcar_lida", arg: "p_conexao" };
  const router = useRouter();
  const [mensagens, setMensagens] = useState(iniciais);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [fechada, setFechada] = useState(!ativo);
  const fim = useRef<HTMLDivElement>(null);
  const ultimo = useRef(iniciais.at(-1)?.id ?? 0);
  const supabase = useRef(createClient());

  // O servidor já marcou como lida: atualiza o número do menu.
  useEffect(() => {
    if (tinhaNaoLidas) router.refresh();
  }, [tinhaNaoLidas, router]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [mensagens.length]);

  useEffect(() => {
    if (fechada) return;
    let parado = false;
    async function buscar() {
      if (document.hidden || parado) return;
      const { data, error } = await supabase.current
        .from(fonte.tabela)
        .select("*")
        .eq(fonte.campo, conexaoId)
        .gt("id", ultimo.current)
        .order("id")
        .returns<Mensagem[]>();
      if (error || parado) return;
      if (data.length) {
        ultimo.current = data.at(-1)!.id;
        setMensagens((m) => [...m, ...data.filter((n) => !m.some((x) => x.id === n.id))]);
        if (data.some((n) => n.autor_id !== eu)) supabase.current.rpc(fonte.lida, { [fonte.arg]: conexaoId }).then(() => {});
      }
    }
    const t = setInterval(buscar, INTERVALO);
    document.addEventListener("visibilitychange", buscar);
    return () => {
      parado = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", buscar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conexaoId, eu, fechada, proposta]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    setErro(undefined);
    const { data, error } = await supabase.current.rpc(fonte.enviar, { [fonte.arg]: conexaoId, p_texto: t });
    setEnviando(false);
    if (error) {
      setErro(error.message);
      if (error.message.includes("fechada")) setFechada(true);
      return;
    }
    setTexto("");
    const nova: Mensagem = { id: Number(data), conexao_id: conexaoId, autor_id: eu, texto: t, criado_em: new Date().toISOString() };
    ultimo.current = Math.max(ultimo.current, nova.id);
    setMensagens((m) => (m.some((x) => x.id === nova.id) ? m : [...m, nova]));
  }

  return (
    <div className="glass flex h-[62vh] min-h-[380px] flex-col overflow-hidden p-0">
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {!mensagens.length && (
          <div className="py-10 text-center">
            <p className="disp text-4xl">{proposta ? "Proposta aceita! ✦" : "É match! ✦"}</p>
            <p className="mt-2 text-sm font-semibold">
              {proposta ? `Combine os detalhes do trabalho com ${nome} por aqui.` : `Você e ${nome} podem conversar. Que tal elogiar um look?`}
            </p>
          </div>
        )}
        {mensagens.map((m) => {
          const minha = m.autor_id === eu;
          return (
            <div key={m.id} className={`flex ${minha ? "justify-end" : "justify-start"}`}>
              <div className={`balao ${minha ? "minha" : "dela"}`}>
                <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                <span className="mt-0.5 block text-right text-[10px] font-semibold opacity-70">{quando(m.criado_em)}</span>
              </div>
            </div>
          );
        })}
        <div ref={fim} />
      </div>

      {erro && !fechada && <p className="bg-white px-4 py-2 text-sm font-bold text-rosa">{erro}</p>}

      {fechada ? (
        <p className="border-t border-white/40 p-4 text-center text-sm font-bold">Esta conversa está fechada.</p>
      ) : !podeEnviar ? (
        <a href="/vip" className="block border-t border-white/40 p-4 text-center text-sm font-bold underline">Para responder, vire VIP →</a>
      ) : (
        <form onSubmit={enviar} className="flex gap-2 border-t border-white/40 p-3">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={1000}
            placeholder="Escreva uma mensagem…"
            aria-label="Mensagem"
            className="inp flex-1 placeholder:text-white/70"
          />
          <button disabled={enviando || !texto.trim()} className="pill pill-sm py disabled:opacity-60">
            {enviando ? "…" : "Enviar"}
          </button>
        </form>
      )}
    </div>
  );
}
