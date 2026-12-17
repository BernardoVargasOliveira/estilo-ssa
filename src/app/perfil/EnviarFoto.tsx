"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BUCKET_FOTOS } from "@/lib/constantes";
import { registrarFoto } from "./actions";

const MAX_MB = 5;

export function EnviarFoto({ userId, restantes }: { userId: string; restantes: number }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function enviar(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) return setErro("Envie uma imagem.");
    if (arquivo.size > MAX_MB * 1024 * 1024) return setErro(`A foto pode ter até ${MAX_MB} MB.`);
    setEnviando(true);
    setErro(undefined);
    const ext = arquivo.name.split(".").pop()?.toLowerCase() || "jpg";
    const caminho = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from(BUCKET_FOTOS).upload(caminho, arquivo, { contentType: arquivo.type });
    if (error) setErro(`Erro no envio: ${error.message}`);
    else {
      const r = await registrarFoto(caminho);
      if (r.erro) setErro(r.erro);
      else router.refresh();
    }
    setEnviando(false);
  }

  if (restantes <= 0) return <p className="text-sm font-semibold">Limite de fotos atingido.</p>;
  return (
    <label className="glass block cursor-pointer border-2 border-dashed p-5 text-center font-extrabold uppercase tracking-wider">
      {enviando ? "Enviando…" : `+ Adicionar look (faltam ${restantes})`}
      <input type="file" accept="image/*" onChange={enviar} disabled={enviando} className="hidden" />
      {erro && <span className="mt-2 block normal-case">{erro}</span>}
    </label>
  );
}
