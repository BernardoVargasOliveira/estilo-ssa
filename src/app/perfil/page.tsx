import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";
import { FormPerfil } from "./FormPerfil";
import { EnviarFoto } from "./EnviarFoto";
import { apagarFoto, apagarPerfil } from "./actions";

const MAX_FOTOS = 6;
const AVISO: Record<Perfil["status"], string> = {
  pendente: "Seu perfil está em análise. Assim que for aprovado, você entra nos rankings.",
  aprovado: "Seu perfil está no ar.",
  rejeitado: "Seu perfil não foi aprovado. Ajuste as fotos e fale com a gente.",
  suspenso: "Seu perfil está suspenso.",
};

export default async function MeuPerfil() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/perfil");

  const { data: perfil } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Perfil>();
  const { data: fotos } = perfil
    ? await supabase.from("fotos").select("*").eq("profile_id", user.id).order("criado_em").returns<Foto[]>()
    : { data: [] as Foto[] };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Meu perfil</h1>
        <form action="/sair" method="post">
          <button className="text-sm text-neutral-400 underline">Sair</button>
        </form>
      </div>

      {perfil && <p className="rounded-xl bg-neutral-900 p-3 text-sm">{AVISO[perfil.status]}</p>}

      {perfil?.status === "aprovado" && (
        <div className="rounded-xl border border-amber-400/40 p-4 text-sm">
          <div className="font-semibold">Seu link de voto para os stories</div>
          <code className="mt-1 block break-all text-amber-400">{site}/p/{perfil.instagram}</code>
          <Link href={`/p/${perfil.instagram}`} className="mt-2 inline-block underline">Ver minha página</Link>
        </div>
      )}

      <FormPerfil perfil={perfil} />

      {perfil && (
        <section className="space-y-3">
          <h2 className="font-semibold">Fotos ({fotos?.length ?? 0}/{MAX_FOTOS})</h2>
          <div className="grid grid-cols-3 gap-2">
            {fotos?.map((f) => (
              <div key={f.id} className="relative aspect-[3/4] overflow-hidden rounded-lg bg-neutral-900">
                <Image src={urlFoto(f.caminho)} alt="" fill sizes="33vw" className="object-cover" />
                <form action={apagarFoto} className="absolute right-1 top-1">
                  <input type="hidden" name="id" value={f.id} />
                  <button className="rounded-full bg-black/70 px-2 text-xs">Remover</button>
                </form>
              </div>
            ))}
          </div>
          <EnviarFoto userId={user.id} restantes={MAX_FOTOS - (fotos?.length ?? 0)} />
          <p className="text-xs text-neutral-500">Fotos de look, só você, sem nudez. Fotos fora das regras levam à suspensão.</p>
        </section>
      )}

      {perfil && (
        <form action={apagarPerfil} className="border-t border-neutral-800 pt-6">
          <button className="text-sm text-red-400 underline">Sair do ranking e apagar meu perfil e fotos</button>
        </form>
      )}
    </div>
  );
}
