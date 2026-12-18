import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { conferirPendentes } from "@/lib/pagamentos";
import { meuParceiro, meuPlano, PLANOS_PARCEIRO, type PlanoParceiro } from "@/lib/marcas";
import { assinarPlano } from "../actions";

export const metadata = { title: "Planos para marcas e promoters · Estilo SSA" };

const dataBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" });

export default async function Planos({ searchParams }: { searchParams: Promise<{ voltou?: string; erro?: string }> }) {
  const { voltou, erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/marcas/planos");

  let aviso: string | null = null;
  if (voltou) {
    try {
      const r = await conferirPendentes(user.id);
      const p = r.find((x) => x.ok && x.tipo === "plano");
      aviso = p?.ok && p.status === "approved"
        ? "Pagamento aprovado! Seu plano já está ligado."
        : "Assim que o pagamento for confirmado, o plano liga sozinho. Pix costuma levar menos de 1 minuto.";
    } catch (e) {
      console.error("conferir plano na volta", e);
      aviso = "Recebemos sua volta. Se o pagamento foi aprovado, o plano liga em alguns minutos.";
    }
  }

  const parceiro = await meuParceiro(supabase);
  if (parceiro?.status !== "aprovado") redirect("/marcas");
  const uso = await meuPlano(supabase);
  const atual: PlanoParceiro = uso?.plano ?? "basico";
  const opcoes = (Object.keys(PLANOS_PARCEIRO) as PlanoParceiro[]).filter((k) =>
    (PLANOS_PARCEIRO[k].para as readonly string[]).includes(parceiro.tipo),
  );

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <div className="flex items-end justify-between gap-3">
        <h1 className="disp glow text-5xl sm:text-6xl">Planos</h1>
        <Link href="/marcas/conta" className="pill pill-sm po">Minha conta</Link>
      </div>
      {aviso && <p className="glass p-4 text-center font-bold">{aviso}</p>}
      {erro && <p className="glass p-4 text-center font-bold">{erro}</p>}

      {uso && (
        <div className="glass grid gap-3 p-5 text-sm sm:grid-cols-3">
          <div>
            <p className="lbl">Seu plano</p>
            <p className="disp text-3xl">{PLANOS_PARCEIRO[atual].nome}</p>
            {atual !== "basico" && uso.plano_ate && <p className="text-xs font-semibold">até {dataBR(uso.plano_ate)}</p>}
          </div>
          <div>
            <p className="lbl">Propostas neste mês</p>
            <p className="disp text-3xl">{uso.propostas_mes}{uso.limite_propostas != null ? ` / ${uso.limite_propostas}` : ""}</p>
            <p className="text-xs font-semibold">{uso.limite_propostas != null ? "renova todo dia 1º" : "sem limite"}</p>
          </div>
          <div>
            <p className="lbl">Vagas abertas</p>
            <p className="disp text-3xl">{uso.vagas_abertas} / {uso.limite_vagas}</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {opcoes.map((k) => {
          const p = PLANOS_PARCEIRO[k];
          const eh = k === atual;
          return (
            <div key={k} className={`glass flex flex-col gap-3 p-5 ${eh ? "ring-4 ring-white" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="disp text-3xl">{p.nome}</p>
                {eh && <span className="stk stk-v text-xs">Seu plano</span>}
              </div>
              <p className="text-xl font-extrabold">{p.texto}</p>
              <ul className="flex-1 space-y-1 text-sm font-semibold">
                {p.beneficios.map((b) => <li key={b}>✓ {b}</li>)}
              </ul>
              {k !== "basico" && (
                <form action={assinarPlano} className="space-y-2">
                  <input type="hidden" name="plano" value={k} />
                  <input name="cpf" inputMode="numeric" autoComplete="off" placeholder="CPF ou CNPJ (só se pedir)" className="inp text-sm" aria-label="CPF ou CNPJ" />
                  <button className="pill pill-sm pw w-full">{eh ? "Somar mais 30 dias" : `Assinar ${p.texto}`}</button>
                </form>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-center text-xs font-semibold">
        Pix ou cartão. Cada pagamento vale 30 dias, sem renovação automática: quando vencer, sua conta volta para o Básico.
        Trocar de plano começa os 30 dias do novo na hora.
      </p>
    </div>
  );
}
