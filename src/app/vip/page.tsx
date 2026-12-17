import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { confirmarPagamento } from "@/lib/mercadopago";
import { meuVip, PLANOS, TOP_GRATIS, validadeVip, VOTOS_GRATIS, type ChavePlano } from "@/lib/vip";
import { assinarVip } from "./actions";

type Props = { searchParams: Promise<{ payment_id?: string; status?: string; collection_status?: string; erro?: string }> };

const LINHAS: [string, string, string][] = [
  ["Ranking", `Só o top ${TOP_GRATIS}`, "Completo e por bairro"],
  ["Votar nos duelos", `${VOTOS_GRATIS} por dia`, "Sem limite"],
  ["Quem está perto e usa o app", "—", "Sim"],
  ["Perfis sugeridos para você", "—", "Sim"],
  ["Oportunidades de marcas e promoters", "—", "Sim"],
  ["Ver quem curtiu seus looks", "Só o total", "Nome e perfil"],
  ["Pedidos de conversa", "3 por dia", "20 por dia"],
  ["Curtir, seguir, responder conversas", "Sim", "Sim"],
  ["Selo VIP no seu perfil", "—", "Sim"],
];

const ATALHOS = [
  ["/ranking", "Ranking completo"],
  ["/sugestoes", "Perfis para você"],
  ["/oportunidades", "Oportunidades"],
  ["/perfil", "Quem curtiu você"],
];

export default async function Vip({ searchParams }: Props) {
  const { payment_id, status, collection_status, erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Voltou do Mercado Pago: confere direto com o Mercado Pago (o aviso automático também faz isso).
  let aviso: string | null = null;
  const st = status ?? collection_status;
  if (payment_id && user) {
    try {
      const r = await confirmarPagamento(payment_id);
      if (r.ok && r.status === "approved") aviso = "Pagamento aprovado! Seu VIP já está ligado.";
      else if (r.ok && (r.status === "pending" || r.status === "in_process"))
        aviso = "Pagamento em análise. Assim que o Mercado Pago confirmar, seu VIP liga sozinho.";
      else aviso = "O pagamento não foi aprovado. Você pode tentar de novo.";
    } catch (e) {
      console.error("confirmar na volta", e);
      aviso = "Recebemos sua volta do Mercado Pago. Se o pagamento foi aprovado, o VIP liga em alguns minutos.";
    }
  } else if (st === "pending" || st === "in_process") {
    aviso = "Pagamento em análise. Assim que o Mercado Pago confirmar, seu VIP liga sozinho.";
  } else if (st && st !== "approved" && st !== "null") {
    aviso = "O pagamento não foi concluído. Você pode tentar de novo.";
  }

  const vip = await meuVip(supabase, !!user);

  const botao = (chave: ChavePlano, rotulo: string, destaque: boolean) =>
    user ? (
      <form action={assinarVip}>
        <input type="hidden" name="plano" value={chave} />
        <button className={`pill w-full ${destaque ? "pw" : "po"}`}>{rotulo} →</button>
      </form>
    ) : (
      <Link href="/entrar?volta=/vip" className={`pill w-full ${destaque ? "pw" : "po"}`}>Entrar para assinar →</Link>
    );

  return (
    <div className="wrap max-w-3xl space-y-8 py-8">
      <div className="text-center">
        <p className="stk text-sm">Estilo SSA</p>
        <h1 className="disp glow mt-3 text-7xl sm:text-8xl">
          Seja <span className="text-sol">VIP</span>
        </h1>
        <p className="mt-3 text-lg font-semibold">Ranking inteiro, quem está perto, votos sem limite e propostas de marcas.</p>
      </div>

      {aviso && <p className="glass p-4 text-center font-bold">{aviso}</p>}
      {erro && <p className="glass p-4 text-center font-bold">Não deu para abrir o pagamento agora. Tente de novo em instantes.</p>}

      {vip.ativo && (
        <div className="glass p-5 text-center">
          <p className="font-extrabold">
            <span className="stk stk-v mr-2">VIP ativo</span> {validadeVip(vip)}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {ATALHOS.map(([href, t]) => (
              <Link key={href} href={href} className="chip chip-off">{t}</Link>
            ))}
          </div>
        </div>
      )}

      {!vip.vitalicio && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="glass flex flex-col p-6 text-center">
            <p className="lbl">{PLANOS.mensal.nome}</p>
            <div className="disp mt-2 text-6xl text-sol">{PLANOS.mensal.texto}</div>
            <p className="mt-2 flex-1 text-sm font-semibold">Pagamento único, sem renovação automática. Quando acabar, é só pagar de novo.</p>
            <div className="mt-4">{botao("mensal", vip.ativo ? "Somar 30 dias" : "Quero 30 dias", false)}</div>
          </div>
          <div className="glass relative flex flex-col p-6 text-center shadow-[0_0_0_3px_#ffe14d]">
            <span className="stk absolute -top-3 left-1/2 -translate-x-1/2 text-xs">Melhor negócio</span>
            <p className="lbl">{PLANOS.vitalicio.nome}</p>
            <div className="disp mt-2 text-6xl text-sol">{PLANOS.vitalicio.texto}</div>
            <p className="mt-2 flex-1 text-sm font-semibold">Paga uma vez e é VIP para sempre. Menos que 7 meses do plano de 30 dias.</p>
            <div className="mt-4">{botao("vitalicio", "Quero vitalício", true)}</div>
          </div>
        </div>
      )}
      <p className="-mt-4 text-center text-xs font-semibold opacity-90">
        Pix ou cartão, numa página segura do Mercado Pago. Não guardamos dados do seu cartão.
      </p>

      <div className="glass overflow-hidden p-2">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider">
              <th className="p-3"></th>
              <th className="p-3">Grátis</th>
              <th className="p-3 text-sol">VIP</th>
            </tr>
          </thead>
          <tbody>
            {LINHAS.map(([o, g, v]) => (
              <tr key={o} className="border-t border-white/20">
                <td className="p-3 font-extrabold">{o}</td>
                <td className="p-3 font-semibold">{g}</td>
                <td className="p-3 font-extrabold">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-center text-xs font-semibold">
        Participar do ranking é grátis. Para ser justo com todo mundo, só os {VOTOS_GRATIS} primeiros votos do dia de cada pessoa
        contam para o ranking oficial e para os prêmios; os votos extras do VIP contam na popularidade do perfil.
        Dúvidas sobre pagamento ou estorno: fale com a gente pelo Instagram. <Link href="/termos" className="underline">Termos</Link>
      </p>
    </div>
  );
}
