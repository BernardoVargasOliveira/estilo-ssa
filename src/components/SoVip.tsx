import Link from "next/link";

// Aviso para quem tenta abrir uma página do VIP sem ser VIP
export function SoVip({ titulo, texto, logado, volta }: { titulo: string; texto: string; logado: boolean; volta: string }) {
  return (
    <div className="wrap max-w-xl space-y-6 py-12 text-center">
      <p className="stk stk-v text-sm">Só VIP</p>
      <h1 className="disp glow text-5xl break-words sm:text-6xl">{titulo}</h1>
      <p className="text-lg font-semibold">{texto}</p>
      <Link href={logado ? "/vip" : `/entrar?volta=${encodeURIComponent(volta)}`} className="pill pw">
        {logado ? "Ver o VIP →" : "Entrar →"}
      </Link>
    </div>
  );
}
