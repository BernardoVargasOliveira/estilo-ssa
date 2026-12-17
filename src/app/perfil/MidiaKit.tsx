import Link from "next/link";
import { NICHOS, PRECOS, type MidiaKit } from "@/lib/marcas";
import { salvarMidiaKit } from "@/app/marcas/actions";

// Mídia kit do VIP: o que as marcas e promoters aprovados veem no catálogo.
export function MidiaKitForm({ kit, vip, aprovado, salvo, erro }: { kit: MidiaKit | null; vip: boolean; aprovado: boolean; salvo: boolean; erro?: string }) {
  if (!vip) {
    return (
      <div id="midia-kit" className="glass flex flex-wrap items-center gap-3 p-5">
        <div className="min-w-0 flex-1">
          <p className="lbl">Mídia kit para marcas</p>
          <p className="text-sm font-semibold">
            No VIP você coloca seus seguidores e quanto cobra por story, reels ou evento, e aparece no catálogo que marcas e promoters de Salvador usam para contratar.
          </p>
        </div>
        <Link href="/vip" className="pill pill-sm pw">Ser VIP</Link>
      </div>
    );
  }
  const num = (v: number | null | undefined) => (v == null ? "" : String(v));
  return (
    <form id="midia-kit" action={salvarMidiaKit} className="glass space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="disp text-4xl">Mídia kit</p>
        <span className="stk stk-v text-xs">VIP</span>
        {kit && <span className={`stk ${kit.visivel ? "" : "stk-w"} text-xs`}>{kit.visivel ? "No catálogo" : "Escondido"}</span>}
      </div>
      <p className="text-sm font-semibold">
        Só marcas e promoters aprovados pela equipe veem isto. Seu WhatsApp e e-mail nunca aparecem: a marca manda uma proposta e o chat só abre se você aceitar.
        {!aprovado && " Você aparece no catálogo depois que seu perfil for aprovado."}
      </p>
      {salvo && <p className="rounded-2xl bg-white px-4 py-2 text-sm font-bold text-rosa">Mídia kit salvo!</p>}
      {erro && <p className="rounded-2xl bg-white px-4 py-2 text-sm font-bold text-rosa">{erro}</p>}

      <label className="lbl">Seguidores no Instagram
        <input name="seguidores" required inputMode="numeric" defaultValue={num(kit?.seguidores)} placeholder="Ex.: 12500" className="inp mt-1" />
        <span className="mt-1 block text-xs font-semibold normal-case tracking-normal">
          {kit?.seguidores_conferido ? "✓ Conferido pela equipe. Se mudar o número, volta a ficar como informado por você." : "Aparece como \"informado pelo perfil\" até a equipe conferir."}
        </span>
      </label>

      <fieldset>
        <legend className="lbl">Nicho (marque até 4)</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(NICHOS).map(([k, v]) => (
            <label key={k} className="chip chip-off cursor-pointer gap-2 has-[:checked]:bg-white has-[:checked]:text-rosa">
              <input type="checkbox" name="nichos" value={k} defaultChecked={kit?.nichos.includes(k as keyof typeof NICHOS)} className="sr-only" />
              {v}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <p className="lbl">Quanto você cobra (deixe vazio o que não faz)</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {PRECOS.map(([k, r]) => (
            <label key={k} className="text-sm font-bold">{r}
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-extrabold">R$</span>
                <input name={k} inputMode="numeric" defaultValue={num(kit?.[k])} placeholder="0" className="inp !pl-10" />
              </div>
            </label>
          ))}
        </div>
      </div>

      <label className="lbl">Sobre você para as marcas (opcional)
        <textarea name="sobre" maxLength={300} rows={3} defaultValue={kit?.sobre ?? ""} placeholder="Ex.: crio conteúdo de moda praia, público 18-30 de Salvador" className="inp mt-1" />
      </label>

      <div className="space-y-2 text-sm font-bold">
        <label className="flex items-center gap-2"><input type="checkbox" name="permuta" defaultChecked={kit?.aceita_permuta} /> Aceito permuta (produto no lugar de dinheiro)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="disponivel" defaultChecked={kit ? kit.disponivel : true} /> Tenho agenda para novos trabalhos</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="visivel" defaultChecked={kit ? kit.visivel : true} /> Aparecer no catálogo das marcas</label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button className="pill pill-sm pw">Salvar mídia kit</button>
        <Link href="/propostas" className="pill pill-sm po">Minhas propostas</Link>
      </div>
    </form>
  );
}
