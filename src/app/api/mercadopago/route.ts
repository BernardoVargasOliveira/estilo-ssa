import { confirmarPagamento } from "@/lib/mercadopago";

// Aviso automático do Mercado Pago quando um pagamento muda (aprovado, estornado...).
// O aviso em si não é confiável: só usamos o número do pagamento e conferimos direto no Mercado Pago.
export async function POST(req: Request) {
  const url = new URL(req.url);
  let corpo: { type?: string; action?: string; data?: { id?: string | number } } = {};
  try {
    corpo = await req.json();
  } catch {}
  const tipo = corpo.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const id = String(corpo.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !id) return Response.json({ ignorado: true });

  try {
    const r = await confirmarPagamento(id);
    return Response.json(r);
  } catch (e) {
    console.error("webhook mercado pago", e);
    // 500 faz o Mercado Pago tentar de novo mais tarde
    return Response.json({ erro: "falhou" }, { status: 500 });
  }
}

export async function GET() {
  return Response.json({ ok: true });
}
