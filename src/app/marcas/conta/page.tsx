import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { meuParceiro, meuPlano, PLANOS_PARCEIRO, TIPOS_PARCEIRO } from "@/lib/marcas";

export const metadata = { title: "Minha conta de parceiro · Estilo SSA" };

const STATUS: Record<string, [string, string]> = {
  aprovado: ["Aprovado", "Você vê o catálogo, manda propostas e publica vagas."],
  pendente: ["Em análise", "Assim que aprovarmos, o catálogo é liberado."],
  rejeitado: ["Não aprovado", "Confira os dados e envie de novo."],
  suspenso: ["Suspenso", "Fale com a gente para entender o motivo."],
};

// Aba "Eu" de marcas e promoters: os dados do parceiro, não o perfil de membro do ranking.
export default async function ContaParceiro() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/marcas/conta");
  const parceiro = await meuParceiro(supabase);
  if (!parceiro) redirect("/marcas");

  const t = TIPOS_PARCEIRO[parceiro.tipo];
  const uso = parceiro.status === "aprovado" ? await meuPlano(supabase) : null;
  const [rotulo, explica] = STATUS[parceiro.status] ?? [parceiro.status, ""];
  const pago = parceiro.pago_em
    ? `Pago em ${new Date(parceiro.pago_em).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}${parceiro.pago_valor ? ` · ${Number(parceiro.pago_valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : ""}`
    : `Falta pagar (${t.texto})`;

  return (
    <div className="wrap max-w-2xl space-y-6 py-8">
      <div className="flex items-end justify-between gap-3">
        <h1 className="disp glow text-5xl sm:text-6xl">Minha conta</h1>
        <form action="/sair" method="post">
          <button className="text-sm font-bold underline">Sair</button>
        </form>
      </div>

      <div className="glass space-y-4 p-6">
        <div>
          <p className="disp text-4xl">{parceiro.nome}</p>
          <p className="text-sm font-semibold">@{parceiro.instagram} · {t.nome}</p>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-2xl bg-black/5 p-3">
            <dt className="lbl">Situação</dt>
            <dd className="mt-1 font-extrabold">{rotulo}</dd>
            <dd className="text-xs font-semibold">{explica}</dd>
          </div>
          <div className="rounded-2xl bg-black/5 p-3">
            <dt className="lbl">Taxa de cadastro</dt>
            <dd className="mt-1 font-extrabold">{pago}</dd>
            <dd className="text-xs font-semibold">Paga uma vez só.</dd>
          </div>
          <div className="rounded-2xl bg-black/5 p-3">
            <dt className="lbl">WhatsApp</dt>
            <dd className="mt-1 font-extrabold">{parceiro.whatsapp}</dd>
            <dd className="text-xs font-semibold">Só a equipe vê.</dd>
          </div>
          <div className="rounded-2xl bg-black/5 p-3">
            <dt className="lbl">Sobre</dt>
            <dd className="mt-1 font-semibold">{parceiro.sobre || "—"}</dd>
          </div>
        </dl>
        {parceiro.status !== "suspenso" && (
          <Link href="/marcas?editar=1" className="pill pill-sm pw">Editar dados</Link>
        )}
      </div>

      {uso && (
        <Link href="/marcas/planos" className="glass flex flex-wrap items-center gap-3 p-5">
          <div className="min-w-0 flex-1">
            <p className="lbl">Plano</p>
            <p className="disp text-3xl">{PLANOS_PARCEIRO[uso.plano].nome}</p>
            <p className="text-xs font-semibold">
              {uso.plano !== "basico" && uso.plano_ate
                ? `Vale até ${new Date(uso.plano_ate).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}`
                : `${uso.propostas_mes} de ${uso.limite_propostas} propostas neste mês`}
            </p>
          </div>
          <span className="pill pill-sm pw">{uso.plano === "basico" ? "Ver planos Pro" : "Ver plano"}</span>
        </Link>
      )}

      {parceiro.status === "aprovado" && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["/marcas", "Catálogo", "Perfis VIP com preços"],
            ["/propostas", "Propostas", "Enviadas e conversas"],
            ["/marcas/oportunidades", "Vagas", "Publique e veja candidatos"],
          ].map(([href, titulo, sub]) => (
            <Link key={href} href={href} className="glass block p-4">
              <p className="disp text-2xl">{titulo}</p>
              <p className="text-xs font-semibold">{sub}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
