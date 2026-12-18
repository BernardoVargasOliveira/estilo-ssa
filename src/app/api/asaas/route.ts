import { confirmarPagamento } from "@/lib/pagamentos";

// Aviso automático do Asaas quando uma cobrança muda (paga, estornada...).
// Confere o token do webhook e depois busca a cobrança direto no Asaas antes de liberar qualquer coisa.
export async function POST(req: Request) {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!esperado || req.headers.get("asaas-access-token") !== esperado) {
    return Response.json({ erro: "token inválido" }, { status: 401 });
  }
  let corpo: { event?: string; payment?: { id?: string } } = {};
  try {
    corpo = await req.json();
  } catch {}
  const id = corpo.payment?.id;
  if (!corpo.event?.startsWith("PAYMENT_") || !id) return Response.json({ ignorado: true });

  try {
    return Response.json(await confirmarPagamento(id));
  } catch (e) {
    console.error("webhook asaas", e);
    // erro de verdade: o Asaas tenta de novo depois
    return Response.json({ erro: "falhou" }, { status: 500 });
  }
}
