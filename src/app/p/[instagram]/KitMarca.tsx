import Link from "next/link";
import { NICHOS, PRECOS, reais, seguidoresBR, type MidiaKit } from "@/lib/marcas";
import { enviarProposta } from "@/app/marcas/actions";

// Bloco que só marcas e promoters aprovados (e o admin) veem na página do perfil.
export function KitMarca({ kit, membroId, nome, podePropor, volta, erro }: {
  kit: MidiaKit; membroId: string; nome: string; podePropor: boolean; volta: string; erro?: string;
}) {
  return (
    <section id="midia-kit" className="glass space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="disp text-4xl">Mídia kit</h2>
        <span className="stk stk-w text-xs">só marcas aprovadas veem</span>
        {!kit.disponivel && <span className="stk text-xs">agenda cheia</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <div className="rounded-3xl bg-white/15 p-4 text-center">
          <div className="disp text-6xl text-sol">{seguidoresBR(kit.seguidores)}</div>
          <div className="text-xs font-bold uppercase tracking-wider">seguidores</div>
          <span className={`stk ${kit.seguidores_conferido ? "stk-v" : "stk-w"} mt-2 text-[10px]`}>
            {kit.seguidores_conferido ? "conferido pela equipe" : "informado pelo perfil"}
          </span>
        </div>
        <div className="space-y-2">
          <ul className="grid grid-cols-2 gap-2">
            {PRECOS.map(([k, r]) => (
              <li key={k} className="rounded-2xl bg-white/15 px-3 py-2 text-sm font-bold">
                {r}<br /><span className="text-xl text-sol">{kit[k] != null ? reais(kit[k]) : "não faz"}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm font-bold">
            {kit.nichos.map((n) => NICHOS[n]).join(" · ")}
            {kit.aceita_permuta && <> · aceita permuta</>}
          </p>
        </div>
      </div>
      {kit.sobre && <p className="whitespace-pre-line font-semibold">{kit.sobre}</p>}

      {podePropor && (kit.proposta_aberta ? (
        <Link href="/propostas" className="pill pw">{kit.proposta_aberta === "aceita" ? "Abrir conversa" : "Proposta enviada · ver"}</Link>
      ) : (
        <form action={enviarProposta} className="space-y-3 border-t border-white/40 pt-4">
          <p className="disp text-3xl">Mandar proposta para {nome}</p>
          {erro && <p className="rounded-2xl bg-white px-4 py-2 text-sm font-bold text-rosa">{erro}</p>}
          <input type="hidden" name="membro" value={membroId} />
          <input type="hidden" name="volta" value={volta} />
          <input name="titulo" required minLength={3} maxLength={80} placeholder="Ex.: 3 stories para a coleção de verão" className="inp" />
          <textarea name="mensagem" required minLength={3} maxLength={800} rows={4} placeholder="O que é o trabalho, datas, entregas" className="inp" />
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-extrabold">R$</span>
            <input name="valor" inputMode="numeric" placeholder="Valor que você oferece (opcional)" className="inp !pl-10" />
          </div>
          <button className="pill pw w-full">Enviar proposta</button>
          <p className="text-xs font-semibold">{nome} recebe a proposta e decide. Se aceitar, o chat abre aqui no site.</p>
        </form>
      ))}
    </section>
  );
}
