import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BAIRROS } from "@/lib/constantes";
import { criarOportunidade, encerrarOportunidade } from "@/app/oportunidades/actions";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";
import { MOTIVOS, type Motivo } from "@/lib/social";

type Denuncia = {
  id: number;
  motivo: Motivo;
  detalhe: string | null;
  trecho: { de: "denunciante" | "denunciado"; texto: string; em: string }[] | null;
  status: string;
  criado_em: string;
  denunciado_id: string;
  denunciado_nome: string | null;
  denunciado_instagram: string | null;
  denunciado_status: string | null;
  denuncias_contra: number;
  denunciante_nome: string | null;
  denunciante_instagram: string | null;
};

const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "short" });

async function resolverDenuncia(formData: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("resolver_denuncia", { p_id: Number(formData.get("id")), p_suspender: formData.get("suspender") === "1" });
  revalidatePath("/admin");
}

async function mudarStatus(formData: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("definir_status", { p_profile: String(formData.get("id")), p_status: String(formData.get("status")) });
  revalidatePath("/admin");
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ s?: string; erro?: string }> }) {
  const { s, erro: erroForm } = await searchParams;
  const filtro = s ?? "pendente";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/admin");
  const { data: ehAdmin } = await supabase.rpc("is_admin");
  if (!ehAdmin) notFound();

  const { data: abertas } = await supabase.rpc("denuncias_abertas");
  const abas = (
    <nav className="flex flex-wrap gap-2">
      {["pendente", "aprovado", "rejeitado", "suspenso"].map((x) => (
        <a key={x} href={`/admin?s=${x}`} className={`chip ${x === filtro ? "chip-on" : "chip-off"}`}>{x}</a>
      ))}
      <a href="/admin?s=denuncias" className={`chip ${filtro === "denuncias" || filtro === "resolvidas" ? "chip-on" : "chip-off"}`}>
        denúncias {!!abertas && <span className="badge ml-2">{abertas}</span>}
      </a>
      <a href="/admin?s=pagamentos" className={`chip ${filtro === "pagamentos" ? "chip-on" : "chip-off"}`}>pagamentos</a>
      <a href="/admin?s=oportunidades" className={`chip ${filtro === "oportunidades" ? "chip-on" : "chip-off"}`}>oportunidades</a>
    </nav>
  );

  if (filtro === "oportunidades") {
    type Op = { id: string; titulo: string; marca: string; descricao: string; bairro: string | null; ativa: boolean; criado_em: string; candidatos: { nome: string; instagram: string; bairro: string }[] };
    const { data: ops, error } = await rpcLista<Op>(supabase, "oportunidades_admin");
    return (
      <div className="wrap max-w-3xl space-y-6 py-8">
        <h1 className="disp glow text-6xl">Admin</h1>
        {abas}
        {error && <p className="glass p-4 text-sm font-bold">Erro: {error.message}. Já rodou o SQL 0006_vip no Supabase?</p>}
        {erroForm && <p className="glass p-4 text-sm font-bold">{erroForm}</p>}
        <form action={criarOportunidade} className="glass space-y-3 p-5">
          <p className="lbl">Nova oportunidade (só VIPs veem)</p>
          <input name="marca" required placeholder="Marca ou promoter (ex.: Loja Axé Moda)" className="inp" />
          <input name="titulo" required placeholder="Título (ex.: Publi de verão)" className="inp" />
          <textarea name="descricao" required rows={3} placeholder="O que procuram, o que oferecem, prazo" className="inp" />
          <select name="bairro" className="inp" defaultValue="">
            <option value="">Qualquer bairro</option>
            {BAIRROS.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <button className="pill pill-sm pw">Publicar</button>
        </form>
        {ops?.map((o) => (
          <div key={o.id} className={`glass space-y-2 p-4 ${o.ativa ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="disp text-3xl">{o.titulo}</div>
                <div className="text-sm font-semibold">{o.marca}{o.bairro && ` · ${o.bairro}`}{!o.ativa && " · encerrada"}</div>
              </div>
              {o.ativa && (
                <form action={encerrarOportunidade}>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="chip chip-off">Encerrar</button>
                </form>
              )}
            </div>
            <p className="lbl">{o.candidatos.length} interessados</p>
            {o.candidatos.map((c) => (
              <a key={c.instagram} href={`/p/${c.instagram}`} className="block text-sm font-bold underline">{c.nome} @{c.instagram} · {c.bairro}</a>
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (filtro === "pagamentos") {
    type Pg = { id: string; nome: string | null; instagram: string | null; valor: number; metodo: string | null; status: string; criado_em: string; vip_ate: string | null };
    const { data: pags, error } = await rpcLista<Pg>(supabase, "pagamentos_admin");
    const STATUS: Record<string, string> = { approved: "aprovado", pending: "pendente", in_process: "em análise", rejected: "recusado", refunded: "estornado", charged_back: "contestado", cancelled: "cancelado" };
    const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "short" });
    return (
      <div className="wrap max-w-3xl space-y-6 py-8">
        <h1 className="disp glow text-6xl">Admin</h1>
        {abas}
        {error && <p className="glass p-4 text-sm font-bold">Erro: {error.message}. Já rodou o SQL 0006_vip no Supabase?</p>}
        {!error && !pags?.length && <p className="font-semibold">Nenhum pagamento ainda.</p>}
        {pags?.map((g) => (
          <div key={g.id} className="glass flex flex-wrap items-center gap-3 p-4 text-sm">
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">{g.nome ?? "Sem perfil"} {g.instagram && <span className="opacity-85">@{g.instagram}</span>}</div>
              <div className="text-xs font-semibold opacity-85">
                {quando(g.criado_em)} · {({ PIX: "Pix", CREDIT_CARD: "cartão", BOLETO: "boleto", UNDEFINED: "a escolher" } as Record<string, string>)[g.metodo ?? ""] ?? g.metodo ?? "?"} · nº {g.id}
                {g.vip_ate && <> · VIP {g.vip_ate === "infinity" ? "vitalício" : `até ${new Date(g.vip_ate).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}`}</>}
              </div>
            </div>
            <span className="font-extrabold">R$ {Number(g.valor).toFixed(2).replace(".", ",")}</span>
            <span className={`stk ${g.status === "approved" ? "stk-v" : "stk-w"}`}>{STATUS[g.status] ?? g.status}</span>
          </div>
        ))}
      </div>
    );
  }

  if (filtro === "denuncias" || filtro === "resolvidas") {
    const { data: denuncias, error } = await rpcLista<Denuncia>(supabase, "denuncias_admin", { p_status: filtro === "denuncias" ? "aberta" : "resolvida" });
    return (
      <div className="wrap max-w-3xl space-y-6 py-8">
        <h1 className="disp glow text-6xl">Admin</h1>
        {abas}
        <div className="flex gap-4 text-sm font-bold">
          <a href="/admin?s=denuncias" className={filtro === "denuncias" ? "underline" : "opacity-75"}>Abertas</a>
          <a href="/admin?s=resolvidas" className={filtro === "resolvidas" ? "underline" : "opacity-75"}>Resolvidas</a>
        </div>
        {error && <p className="glass p-4 text-sm font-bold">Erro: {error.message}. Já rodou o SQL 0004 no Supabase?</p>}
        {!error && !denuncias?.length && <p className="font-semibold">Nenhuma denúncia aqui.</p>}
        {denuncias?.map((d) => (
          <div key={d.id} className="glass space-y-3 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="stk text-sm">{MOTIVOS[d.motivo] ?? d.motivo}</span>
              <span className="text-xs font-semibold">{dataHora(d.criado_em)}</span>
            </div>
            <div className="text-sm font-semibold">
              <div>
                Denunciado:{" "}
                {d.denunciado_instagram ? (
                  <a href={`/p/${d.denunciado_instagram}`} className="font-extrabold underline">{d.denunciado_nome} (@{d.denunciado_instagram})</a>
                ) : (
                  <b>perfil apagado</b>
                )}
                {d.denunciado_status && <> · status: {d.denunciado_status}</>} · {d.denuncias_contra}{" "}
                {d.denuncias_contra === 1 ? "denúncia" : "denúncias"} no total
              </div>
              <div>
                Quem denunciou: {d.denunciante_nome ? `${d.denunciante_nome} (@${d.denunciante_instagram})` : "pessoa sem perfil público"}
              </div>
            </div>
            {d.detalhe && <p className="rounded-xl bg-white/20 p-3 text-sm">&ldquo;{d.detalhe}&rdquo;</p>}
            {!!d.trecho?.length && (
              <details className="text-sm">
                <summary className="cursor-pointer font-bold">Ver as últimas {d.trecho.length} mensagens da conversa</summary>
                <div className="mt-2 max-h-80 space-y-1 overflow-y-auto rounded-xl bg-black/15 p-3">
                  {d.trecho.map((m, i) => (
                    <p key={i}>
                      <b>{m.de === "denunciado" ? d.denunciado_nome ?? "Denunciado" : d.denunciante_nome ?? "Quem denunciou"}:</b> {m.texto}{" "}
                      <span className="text-[10px] opacity-70">{dataHora(m.em)}</span>
                    </p>
                  ))}
                </div>
              </details>
            )}
            {d.status === "aberta" && (
              <div className="flex flex-wrap gap-2">
                <form action={resolverDenuncia}>
                  <input type="hidden" name="id" value={d.id} />
                  <button className="chip chip-off">Resolver sem ação</button>
                </form>
                {d.denunciado_status && d.denunciado_status !== "suspenso" && (
                  <form action={resolverDenuncia}>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="suspender" value="1" />
                    <button className="chip chip-on">Suspender perfil e resolver</button>
                  </form>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  const { data: perfis } = await supabase
    .from("profiles")
    .select("*")
    .eq("status", filtro)
    .order("criado_em")
    .returns<(Perfil & { nascimento: string })[]>();
  const ids = (perfis ?? []).map((p) => p.id);
  const { data: fotos } = ids.length
    ? await supabase.from("fotos").select("*").in("profile_id", ids).returns<Foto[]>()
    : { data: [] as Foto[] };

  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <h1 className="disp glow text-6xl">Admin</h1>
      {abas}
      {!perfis?.length && <p className="font-semibold">Nada aqui.</p>}
      {perfis?.map((p) => (
        <div key={p.id} className="glass space-y-3 p-4">
          <div>
            <div className="disp text-3xl">{p.nome}</div>
            <div className="text-sm font-semibold">{p.categoria} · {p.bairro}</div>
            <a href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noopener noreferrer" className="text-sm font-bold underline">
              @{p.instagram}
            </a>
            <div className="text-xs opacity-85">Nascimento declarado: {p.nascimento}</div>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {fotos?.filter((f) => f.profile_id === p.id).map((f) => (
              <div key={f.id} className="relative h-40 w-28 shrink-0 overflow-hidden rounded-xl">
                <Image src={urlFoto(f.caminho)} alt="" fill sizes="112px" className="object-cover" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {[["aprovado", "Aprovar"], ["rejeitado", "Rejeitar"], ["suspenso", "Suspender"]].map(([st, label]) =>
              st === filtro ? null : (
                <form key={st} action={mudarStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="status" value={st} />
                  <button className={`chip ${st === "aprovado" ? "chip-on" : "chip-off"}`}>{label}</button>
                </form>
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
