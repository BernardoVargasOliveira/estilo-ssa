import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { meuVip } from "@/lib/vip";
import { FotoCard } from "@/components/FotoCard";
import { SoVip } from "@/components/SoVip";

type Sugestao = { id: string; nome: string; instagram: string; bairro: string; categoria: string; capa: string | null; motivo: string };

export default async function Sugestoes() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const vip = await meuVip(supabase, !!user);
  if (!vip.ativo) {
    return <SoVip titulo="Perfis para você" texto="Com o VIP, a gente sugere perfis parecidos com os que você curte e segue." logado={!!user} volta="/sugestoes" />;
  }
  const { data } = await rpcLista<Sugestao>(supabase, "sugestoes_para_mim");
  const lista = data ?? [];

  return (
    <div className="wrap max-w-4xl space-y-6 py-8">
      <div className="text-center">
        <h1 className="disp glow text-6xl sm:text-7xl">Perfis para <span className="text-sol">você</span></h1>
        <p className="mt-2 font-semibold">Escolhidos a partir de quem você curte e segue. Quanto mais você curte, melhor fica.</p>
      </div>
      {!lista.length && <p className="text-center font-semibold">Ainda não temos sugestões. Curta alguns looks e volte aqui.</p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {lista.map((s, i) => (
          <Link key={s.id} href={`/p/${s.instagram}`} className={`card aspect-[3/4] ${i % 2 ? "r" : ""}`}>
            <FotoCard url={s.capa ? urlFoto(s.capa) : undefined} alt={s.nome} sizes="(max-width:640px) 50vw, 300px" />
            <span className="stk absolute left-3 top-3 text-xs">{s.motivo}</span>
            <div className="nm">
              <div className="disp text-3xl">{s.nome}</div>
              <div className="text-xs font-semibold">@{s.instagram} · {s.bairro}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
