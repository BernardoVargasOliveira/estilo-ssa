"use client";

import { useActionState } from "react";
import Link from "next/link";
import { BAIRROS } from "@/lib/constantes";
import type { Perfil } from "@/lib/tipos";
import { salvarPerfil, type Estado } from "./actions";

const campo = "w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2";

export function FormPerfil({ perfil }: { perfil: Perfil | null }) {
  const [estado, acao, pendente] = useActionState<Estado, FormData>(salvarPerfil, {});
  const novo = !perfil;
  return (
    <form action={acao} className="space-y-3">
      <label className="block text-sm">
        Nome que aparece
        <input name="nome" required minLength={2} maxLength={40} defaultValue={perfil?.nome} className={campo} />
      </label>
      <label className="block text-sm">
        Instagram (sem @)
        <input name="instagram" required maxLength={31} defaultValue={perfil?.instagram} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          Categoria
          <select name="categoria" required defaultValue={perfil?.categoria ?? ""} className={campo}>
            <option value="" disabled>Escolha</option>
            <option value="mulher">Mulheres</option>
            <option value="homem">Homens</option>
          </select>
        </label>
        <label className="block text-sm">
          Bairro
          <select name="bairro" required defaultValue={perfil?.bairro ?? ""} className={campo}>
            <option value="" disabled>Escolha</option>
            {BAIRROS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-sm">
        Bio curta (opcional)
        <input name="bio" maxLength={160} defaultValue={perfil?.bio ?? ""} className={campo} />
      </label>
      {novo && (
        <>
          <label className="block text-sm">
            Data de nascimento
            <input name="nascimento" type="date" required className={campo} />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="maior" required className="mt-1" />
            Tenho 18 anos ou mais e posso mostrar um documento se pedirem.
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="termos" required className="mt-1" />
            <span>
              Li e aceito os <Link href="/termos" className="underline">termos</Link> e autorizo o uso das minhas fotos no site enquanto meu perfil existir.
            </span>
          </label>
        </>
      )}
      <button disabled={pendente} className="w-full rounded-full bg-amber-400 py-2 font-semibold text-neutral-950 disabled:opacity-60">
        {novo ? "Enviar para aprovação" : "Salvar"}
      </button>
      {estado.erro && <p className="text-sm text-red-400">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-400">Salvo.</p>}
    </form>
  );
}
