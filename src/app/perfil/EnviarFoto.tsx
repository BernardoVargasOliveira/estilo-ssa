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
    if (error) setErro(error.message);
    else {
      await registrarFoto(caminho);
      router.refresh();
    }
    setEnviando(false);
  }

  if (restantes <= 0) return <p className="text-sm text-neutral-400">Limite de fotos atingido.</p>;
  return (
    <label className="block cursor-pointer rounded-xl border border-dashed border-neutral-700 p-4 text-center text-sm">
      {enviando ? "Enviando…" : `Adicionar foto de look (faltam ${restantes})`}
      <input type="file" accept="image/*" onChange={enviar} disabled={enviando} className="hidden" />
      {erro && <span className="mt-2 block text-red-400">{erro}</span>}
    </label>
  );
}
