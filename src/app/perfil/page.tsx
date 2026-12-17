import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";
import { FormPerfil } from "./FormPerfil";
import { EnviarFoto } from "./EnviarFoto";
import { apagarFoto, apagarPerfil, mudarPedidos } from "./actions";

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
    <div className="wrap max-w-3xl space-y-8 py-8">
      <div className="flex items-end justify-between">
        <h1 className="disp glow text-6xl">Meu perfil</h1>
        <form action="/sair" method="post">
          <button className="text-sm font-bold underline">Sair</button>
        </form>
      </div>

      {perfil && <p className="glass p-4 text-sm font-semibold">{AVISO[perfil.status]}</p>}

      {perfil?.status === "aprovado" && (
        <div className="glass p-5">
          <p className="stk text-sm">No ar</p>
          <p className="lbl mt-4">Seu link de voto para os stories</p>
          <code className="disp mt-1 block break-all text-3xl text-sol">{site}/p/{perfil.instagram}</code>
          <Link href={`/p/${perfil.instagram}`} className="pill pill-sm po mt-3">Ver minha página</Link>
        </div>
      )}

      {perfil?.status === "aprovado" && (
        <div className="glass flex flex-wrap items-center gap-3 p-5">
          <div className="min-w-0 flex-1">
            <p className="lbl">Pedidos de conversa</p>
            <p className="text-sm font-semibold">
              {perfil.aceita_pedidos === false
                ? "Desligado: ninguém pode te pedir para conversar."
                : "Ligado: quem tem perfil aprovado pode te pedir. O chat só abre se você aceitar."}
            </p>
          </div>
          <form action={mudarPedidos}>
            <input type="hidden" name="aceita" value={perfil.aceita_pedidos === false ? "1" : "0"} />
            <button className="pill pill-sm pw">{perfil.aceita_pedidos === false ? "Ligar" : "Desligar"}</button>
          </form>
          <Link href="/conversas" className="pill pill-sm po">Abrir Papo</Link>
        </div>
      )}

      <FormPerfil key={perfil ? `${perfil.nome}|${perfil.instagram}|${perfil.categoria}|${perfil.bairro}|${perfil.bio}` : "novo"} perfil={perfil} />

      {perfil && (
        <section className="space-y-3">
          <h2 className="disp text-4xl">Meus looks <span className="text-2xl">{fotos?.length ?? 0}/{MAX_FOTOS}</span></h2>
          <div className="grid grid-cols-3 gap-3">
            {fotos?.map((f) => (
              <div key={f.id} className="card aspect-[3/4]">
                <Image src={urlFoto(f.caminho)} alt="" fill sizes="33vw" className="object-cover" />
                <form action={apagarFoto} className="absolute right-2 top-2">
                  <input type="hidden" name="id" value={f.id} />
                  <button className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-rosa">Remover</button>
                </form>
              </div>
            ))}
          </div>
          <EnviarFoto userId={user.id} restantes={MAX_FOTOS - (fotos?.length ?? 0)} />
          <p className="text-xs font-semibold">Fotos de look, só você, sem nudez. Fotos fora das regras levam à suspensão.</p>
        </section>
      )}

      {perfil && (
        <form action={apagarPerfil} className="pt-2 text-center">
          <button className="text-sm font-bold underline">Sair do ranking e apagar meu perfil e fotos</button>
        </form>
      )}
    </div>
  );
}
