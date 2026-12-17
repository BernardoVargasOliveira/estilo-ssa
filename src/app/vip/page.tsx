import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { confirmarPagamento } from "@/lib/mercadopago";
import { dataBR, meuVip, TOP_GRATIS, VIP_DIAS, VIP_PRECO_TEXTO } from "@/lib/vip";
import { assinarVip } from "./actions";

type Props = { searchParams: Promise<{ payment_id?: string; status?: string; collection_status?: string; erro?: string }> };

const LINHAS: [string, string, string][] = [
  ["Votar nos duelos", "50 por dia", "50 por dia (igual)"],
  ["Ranking", `Top ${TOP_GRATIS}`, "Completo"],
  ["Filtro por bairro no ranking", "—", "Sim"],
  ["Curtir, seguir, conversar", "Sim", "Sim"],
  ["Pedidos de conversa", "3 por dia", "20 por dia"],
  ["Ver quem curtiu seus looks", "Só o total", "Nome e perfil"],
  ["Selo VIP no seu perfil", "—", "Sim"],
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

  return (
    <div className="wrap max-w-3xl space-y-8 py-8">
      <div className="text-center">
        <p className="stk text-sm">Estilo SSA</p>
        <h1 className="disp glow mt-3 text-7xl sm:text-8xl">
          Seja <span className="text-sol">VIP</span>
        </h1>
        <p className="mt-3 text-lg font-semibold">Veja o ranking inteiro, descubra quem curtiu você e puxe mais conversa.</p>
      </div>

      {aviso && <p className="glass p-4 text-center font-bold">{aviso}</p>}
      {erro && <p className="glass p-4 text-center font-bold">Não deu para abrir o pagamento agora. Tente de novo em instantes.</p>}

      <div className="glass p-6 text-center">
        <div className="disp text-7xl text-sol">{VIP_PRECO_TEXTO}</div>
        <p className="text-sm font-bold uppercase tracking-widest">por {VIP_DIAS} dias · Pix ou cartão</p>
        <p className="mt-2 text-sm font-semibold">Pagamento único, sem renovação automática. Quando acabar, é só pagar de novo.</p>

        {vip.ativo && vip.ate && (
          <p className="mt-4 font-extrabold">
            <span className="stk stk-v mr-2">VIP ativo</span> até {dataBR(vip.ate)}
          </p>
        )}

        <div className="mt-5">
          {user ? (
            <form action={assinarVip}>
              <button className="pill pw w-full sm:w-auto">{vip.ativo ? `Somar mais ${VIP_DIAS} dias` : "Quero ser VIP"} →</button>
            </form>
          ) : (
            <Link href="/entrar?volta=/vip" className="pill pw">Entrar para ser VIP →</Link>
          )}
        </div>
        <p className="mt-3 text-xs font-semibold opacity-90">Você paga numa página segura do Mercado Pago. Não guardamos dados do seu cartão.</p>
      </div>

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
        Participar do ranking é grátis. O VIP não dá votos extras: quem ganha prêmio é decidido só pelos votos grátis.
        Dúvidas sobre pagamento ou estorno: fale com a gente pelo Instagram. <Link href="/termos" className="underline">Termos</Link>
      </p>
    </div>
  );
}
