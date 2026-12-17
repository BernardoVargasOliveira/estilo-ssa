"use client";

import { useActionState } from "react";
import Link from "next/link";
import { BAIRROS } from "@/lib/constantes";
import type { Perfil } from "@/lib/tipos";
import { salvarPerfil, type Estado } from "./actions";

const campo = "inp mt-1";

export function FormPerfil({ perfil }: { perfil: Perfil | null }) {
  const [estado, acao, pendente] = useActionState<Estado, FormData>(salvarPerfil, {});
  const novo = !perfil;
  return (
    <form action={acao} className="glass space-y-4 p-5">
      <label className="lbl">
        Nome que aparece
        <input name="nome" required minLength={2} maxLength={40} defaultValue={perfil?.nome} className={campo} />
      </label>
      <label className="lbl">
        Instagram (sem @)
        <input name="instagram" required maxLength={31} defaultValue={perfil?.instagram} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="lbl">
          Categoria
          <select name="categoria" required defaultValue={perfil?.categoria ?? ""} className={campo}>
            <option value="" disabled>Escolha</option>
            <option value="mulher">Mulheres</option>
            <option value="homem">Homens</option>
          </select>
        </label>
        <label className="lbl">
          Bairro
          <select name="bairro" required defaultValue={perfil?.bairro ?? ""} className={campo}>
            <option value="" disabled>Escolha</option>
            {BAIRROS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="lbl">
        Bio curta (opcional)
        <input name="bio" maxLength={160} defaultValue={perfil?.bio ?? ""} className={campo} />
      </label>
      {novo && (
        <>
          <label className="lbl">
            Data de nascimento
            <input name="nascimento" type="date" required className={campo} />
          </label>
          <label className="flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" name="maior" required className="mt-1" />
            Tenho 18 anos ou mais e posso mostrar um documento se pedirem.
          </label>
          <label className="flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" name="termos" required className="mt-1" />
            <span>
              Li e aceito os <Link href="/termos" className="underline">termos</Link> e autorizo o uso das minhas fotos no site enquanto meu perfil existir.
            </span>
          </label>
        </>
      )}
      <button disabled={pendente} className="pill py w-full disabled:opacity-60">
        {novo ? "Enviar para aprovação" : "Salvar"}
      </button>
      {estado.erro && <p className="text-sm font-bold">{estado.erro}</p>}
      {estado.ok && <p className="text-sm font-bold">Salvo.</p>}
    </form>
  );
}
