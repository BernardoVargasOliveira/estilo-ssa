import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";
import { FormPerfil } from "./FormPerfil";
import { EnviarFoto } from "./EnviarFoto";
import { apagarFoto, apagarPerfil, mudarPedidos } from "./actions";
import { Avatar } from "@/components/Avatar";
import { rpcLista } from "@/lib/dados";
import { meuVip, PLANOS, validadeVip } from "@/lib/vip";
import { meuParceiro, type MidiaKit } from "@/lib/marcas";
import { MidiaKitForm } from "./MidiaKit";

type Curtiu = { nome: string; instagram: string; capa: string | null; curtidas: number; ultima_em: string };

const MAX_FOTOS = 6;
const AVISO: Record<Perfil["status"], string> = {
  pendente: "Seu perfil está em análise. Assim que for aprovado, você entra nos rankings.",
  aprovado: "Seu perfil está no ar.",
  rejeitado: "Seu perfil não foi aprovado. Ajuste as fotos e fale com a gente.",
  suspenso: "Seu perfil está suspenso.",
};

export default async function MeuPerfil({ searchParams }: { searchParams: Promise<{ kit?: string; erro?: string }> }) {
  const { kit: kitSalvo, erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/perfil");

  const { data: perfil } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Perfil>();
  // Marca ou promoter sem perfil de membro: a aba "Eu" é a conta de parceiro
  if (!perfil && (await meuParceiro(supabase))) redirect("/marcas/conta");
  const { data: fotos } = perfil
    ? await supabase.from("fotos").select("*").eq("profile_id", user.id).order("criado_em").returns<Foto[]>()
    : { data: [] as Foto[] };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const vip = await meuVip(supabase, true);
  const { data: totalCurtiu } = perfil ? await supabase.rpc("total_quem_me_curtiu") : { data: 0 };
  const { data: quemCurtiu } = perfil && vip.ativo ? await rpcLista<Curtiu>(supabase, "quem_me_curtiu") : { data: null };
  const { data: kits } = perfil && vip.ativo ? await rpcLista<MidiaKit>(supabase, "meu_midia_kit") : { data: null };

  return (
    <div className="wrap max-w-3xl space-y-8 py-8">
      <div className="flex items-end justify-between">
        <h1 className="disp glow text-6xl">Meu perfil</h1>
        <form action="/sair" method="post">
          <button className="text-sm font-bold underline">Sair</button>
        </form>
      </div>

      {perfil && <p className="glass p-4 text-sm font-semibold">{AVISO[perfil.status]}</p>}

      <div className="glass flex flex-wrap items-center gap-3 p-5">
        <div className="min-w-0 flex-1">
          <p className="lbl">Plano</p>
          {vip.ativo ? (
            <p className="text-sm font-semibold"><span className="stk stk-v mr-2">VIP</span> {validadeVip(vip)} · <Link href="/sugestoes" className="underline">perfis para você</Link> · <Link href="/oportunidades" className="underline">oportunidades</Link></p>
          ) : (
            <p className="text-sm font-semibold">Grátis. Com o VIP ({PLANOS.mensal.texto} por 30 dias ou {PLANOS.vitalicio.texto} vitalício) você vê o ranking inteiro, conversa no chat, abre o perfil de quem está perto e vê quem curtiu você.</p>
          )}
        </div>
        <Link href="/vip" className="pill pill-sm pw">{vip.vitalicio ? "VIP" : vip.ativo ? "Somar dias" : "Ser VIP"}</Link>
      </div>

      {perfil && (
        <div className="glass p-5">
          <p className="lbl">Quem curtiu seus looks</p>
          {quemCurtiu ? (
            quemCurtiu.length ? (
              <ul className="mt-3 space-y-2">
                {quemCurtiu.map((q) => (
                  <li key={q.instagram}>
                    <Link href={`/p/${q.instagram}`} className="rk flex items-center gap-3 p-2">
                      <Avatar url={q.capa ? urlFoto(q.capa) : undefined} alt={q.nome} size={40} />
                      <div className="flex-1">
                        <div className="font-extrabold">{q.nome}</div>
                        <div className="text-xs font-semibold opacity-85">@{q.instagram}</div>
                      </div>
                      <span className="text-sm font-extrabold">{q.curtidas} ♥</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm font-semibold">Ninguém com perfil curtiu ainda. Compartilhe seu link!</p>
            )
          ) : (
            <p className="mt-1 text-sm font-semibold">
              {Number(totalCurtiu ?? 0) > 0
                ? <>{String(totalCurtiu)} {Number(totalCurtiu) === 1 ? "pessoa curtiu" : "pessoas curtiram"} seus looks. <Link href="/vip" className="underline">Veja quem com o VIP</Link>.</>
                : "Quando alguém curtir seus looks, aparece aqui."}
            </p>
          )}
        </div>
      )}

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
          <div className="w-full sm:w-auto sm:min-w-0 sm:flex-1">
            <p className="lbl">Pedidos de conversa</p>
            <p className="text-sm font-semibold">
              {perfil.aceita_pedidos === false
                ? "Desligado: ninguém pode te pedir para conversar."
                : vip.ativo
                  ? "Ligado: quem tem VIP pode te pedir. O chat só abre se você aceitar."
                  : "Ligado: você recebe pedidos, mas para aceitar e conversar precisa do VIP."}
            </p>
          </div>
          <form action={mudarPedidos}>
            <input type="hidden" name="aceita" value={perfil.aceita_pedidos === false ? "1" : "0"} />
            <button className="pill pill-sm pw">{perfil.aceita_pedidos === false ? "Ligar" : "Desligar"}</button>
          </form>
          <Link href="/conversas" className="pill pill-sm po">Abrir Papo</Link>
        </div>
      )}

      {perfil && (
        <MidiaKitForm kit={kits?.[0] ?? null} vip={vip.ativo} aprovado={perfil.status === "aprovado"} salvo={kitSalvo === "ok"} erro={erro} />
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
