import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { rpcLista } from "@/lib/dados";
import { urlFoto } from "@/lib/fotos";
import { BAIRROS } from "@/lib/constantes";
import { conferirPendentes } from "@/lib/pagamentos";
import { FotoCard } from "@/components/FotoCard";
import { meuParceiro, meuPlano, PLANOS_PARCEIRO, NICHOS, PRECOS, reais, seguidoresBR, TIPOS_PARCEIRO, type ItemCatalogo, type Parceiro } from "@/lib/marcas";
import { cadastrarParceiro, pagarCadastro } from "./actions";

export const metadata = { title: "Para marcas e promoters · Estilo SSA" };

type Busca = {
  erro?: string; editar?: string; voltou?: string;
  cat?: string; bairro?: string; nicho?: string; min?: string; max?: string; ordem?: string; todos?: string;
};

export default async function Marcas({ searchParams }: { searchParams: Promise<Busca> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Voltou da página de pagamento: confere as cobranças pendentes direto no Asaas (o aviso automático também faz isso)
  let aviso: string | null = null;
  if (q.voltou && user) {
    try {
      const r = await conferirPendentes(user.id);
      const st = r.find((x) => x.ok && x.tipo === "parceiro");
      if (st?.ok && st.status === "approved") aviso = "Pagamento aprovado! Agora é só esperar a análise do seu cadastro.";
      else aviso = "Assim que o pagamento for confirmado, seu cadastro vai para análise. Pix costuma levar menos de 1 minuto.";
    } catch (e) {
      console.error("conferir parceiro na volta", e);
      aviso = "Recebemos sua volta. Se o pagamento foi aprovado, ele aparece aqui em alguns minutos.";
    }
  }

  const parceiro = user ? await meuParceiro(supabase) : null;
  const titulo = (
    <div className="text-center">
      <p className="stk text-sm">Para marcas e promoters</p>
      <h1 className="disp glow mt-3 text-6xl sm:text-8xl">Ache quem tem <span className="text-sol">estilo</span></h1>
    </div>
  );
  const avisos = (
    <>
      {aviso && <p className="glass p-4 text-center font-bold">{aviso}</p>}
      {q.erro && <p className="glass p-4 text-center font-bold">{q.erro}</p>}
    </>
  );

  // Visitante ou ainda sem cadastro
  if (!user || !parceiro || q.editar) {
    return (
      <div className="wrap max-w-3xl space-y-8 py-8">
        {titulo}
        {avisos}
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["1", "Cadastre sua marca", "Pague a taxa única de cadastro e a gente confere se a marca é real."],
            ["2", "Veja o catálogo", "Perfis VIP de Salvador com seguidores, nicho, bairro, posição no ranking e quanto cobram."],
            ["3", "Mande a proposta", "A pessoa aceita ou recusa. Se aceitar, vocês combinam tudo pelo chat do site."],
          ].map(([n, t, d]) => (
            <div key={n} className="glass p-5">
              <div className="disp text-5xl text-sol">{n}</div>
              <p className="disp mt-1 text-2xl">{t}</p>
              <p className="mt-1 text-sm font-semibold">{d}</p>
            </div>
          ))}
        </div>

        <div className="glass p-5">
          <p className="lbl">Taxa única de cadastro</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {Object.entries(TIPOS_PARCEIRO).map(([k, t]) => (
              <li key={k} className="flex justify-between rounded-2xl bg-white/15 px-4 py-2 font-extrabold">
                <span>{t.nome}</span><span className="text-sol">{t.texto}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs font-semibold">Pix ou cartão. Paga uma vez só. Se o cadastro não for aprovado, devolvemos o valor.</p>
        </div>

        {!user ? (
          <div className="text-center">
            <Link href="/entrar?volta=/marcas" className="pill pw">Entrar para cadastrar →</Link>
          </div>
        ) : (
          <FormParceiro parceiro={parceiro} />
        )}
      </div>
    );
  }

  if (parceiro.status !== "aprovado") {
    const t = TIPOS_PARCEIRO[parceiro.tipo];
    return (
      <div className="wrap max-w-2xl space-y-6 py-8">
        {titulo}
        {avisos}
        <div className="glass space-y-3 p-6 text-center">
          <p className="disp text-4xl">{parceiro.nome}</p>
          <p className="text-sm font-semibold">@{parceiro.instagram} · {t.nome}</p>
          {parceiro.status === "suspenso" ? (
            <p className="font-bold">Sua conta de parceiro está suspensa. Fale com a gente.</p>
          ) : parceiro.status === "rejeitado" ? (
            <p className="font-bold">Seu cadastro não foi aprovado. Confira os dados e envie de novo.</p>
          ) : !parceiro.pago_em ? (
            <>
              <p className="font-bold">Falta só pagar a taxa de cadastro ({t.texto}). Depois a gente analisa e libera o catálogo.</p>
              <form action={pagarCadastro} className="mx-auto max-w-sm space-y-3 text-left">
                <label className="lbl">CPF ou CNPJ de quem paga
                  <input name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" className="inp mt-1" />
                  <span className="mt-1 block text-xs font-semibold normal-case tracking-normal">A plataforma de pagamento pede na primeira compra. Não aparece para ninguém.</span>
                </label>
                <button className="pill pw w-full">Pagar {t.texto} com Pix ou cartão →</button>
              </form>
            </>
          ) : (
            <>
              <p className="stk stk-v text-sm">Pago</p>
              <p className="font-bold">Cadastro em análise. Assim que aprovarmos, o catálogo aparece aqui.</p>
            </>
          )}
          {parceiro.status !== "suspenso" && <Link href="/marcas?editar=1" className="block text-sm font-bold underline">Editar dados</Link>}
        </div>
      </div>
    );
  }

  // Parceiro aprovado: catálogo
  const filtros = {
    p_categoria: q.cat === "mulher" || q.cat === "homem" ? q.cat : null,
    p_bairro: q.bairro && (BAIRROS as readonly string[]).includes(q.bairro) ? q.bairro : null,
    p_nicho: q.nicho && q.nicho in NICHOS ? q.nicho : null,
    p_min_seguidores: q.min ? Number(q.min) || null : null,
    p_preco_max: q.max ? Number(q.max) || null : null,
    p_so_disponivel: q.todos !== "1",
    p_ordem: q.ordem === "seguidores" || q.ordem === "preco" ? q.ordem : "ranking",
  };
  const [{ data, error }, uso] = await Promise.all([
    rpcLista<ItemCatalogo>(supabase, "catalogo_marcas", filtros),
    meuPlano(supabase),
  ]);
  const lista = data ?? [];
  const sel = "inp !w-auto !py-2 text-sm";

  return (
    <div className="wrap max-w-5xl space-y-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="stk text-sm">{parceiro.nome}</p>
          <h1 className="disp glow mt-2 text-6xl">Catálogo</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/propostas" className="pill pill-sm pw">Minhas propostas</Link>
          <Link href="/marcas/oportunidades" className="pill pill-sm po">Minhas oportunidades</Link>
        </div>
      </div>
      {uso && (
        <Link href="/marcas/planos" className="glass rk flex flex-wrap items-center gap-3 p-4 text-sm font-bold">
          <span className="stk text-xs">{PLANOS_PARCEIRO[uso.plano].nome}</span>
          <span className="flex-1">
            {uso.limite_propostas != null
              ? `${uso.propostas_mes} de ${uso.limite_propostas} propostas usadas neste mês`
              : "Propostas sem limite"} · {uso.vagas_abertas} de {uso.limite_vagas} vagas abertas
          </span>
          <span className="underline">{uso.plano === "basico" ? "Ver planos Pro →" : "Meu plano →"}</span>
        </Link>
      )}
      {avisos}
      {error && <p className="glass p-4 text-sm font-bold">Erro: {error.message}</p>}

      <form className="glass flex flex-wrap items-center gap-2 p-4" method="get">
        <select name="cat" defaultValue={q.cat ?? ""} className={sel} aria-label="Categoria">
          <option value="">Mulheres e homens</option>
          <option value="mulher">Mulheres</option>
          <option value="homem">Homens</option>
        </select>
        <select name="bairro" defaultValue={q.bairro ?? ""} className={sel} aria-label="Bairro">
          <option value="">Toda Salvador</option>
          {BAIRROS.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select name="nicho" defaultValue={q.nicho ?? ""} className={sel} aria-label="Nicho">
          <option value="">Todos os nichos</option>
          {Object.entries(NICHOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="min" defaultValue={q.min ?? ""} className={sel} aria-label="Seguidores">
          <option value="">Qualquer nº de seguidores</option>
          {[1000, 5000, 10000, 50000, 100000].map((n) => <option key={n} value={n}>{seguidoresBR(n)}+ seguidores</option>)}
        </select>
        <select name="max" defaultValue={q.max ?? ""} className={sel} aria-label="Preço">
          <option value="">Qualquer preço</option>
          {[100, 300, 500, 1000, 3000].map((n) => <option key={n} value={n}>menor preço até {reais(n)}</option>)}
        </select>
        <select name="ordem" defaultValue={q.ordem ?? "ranking"} className={sel} aria-label="Ordem">
          <option value="ranking">Melhor no ranking</option>
          <option value="seguidores">Mais seguidores</option>
          <option value="preco">Menor preço</option>
        </select>
        <label className="flex items-center gap-1 text-sm font-bold">
          <input type="checkbox" name="todos" value="1" defaultChecked={q.todos === "1"} /> incluir indisponíveis
        </label>
        <button className="pill pill-sm pw">Filtrar</button>
      </form>

      <p className="text-sm font-semibold">{lista.length} {lista.length === 1 ? "perfil" : "perfis"}. Valores informados pela própria pessoa; combine o final pelo chat.</p>

      {!lista.length && !error && <p className="glass p-6 text-center font-semibold">Ninguém com esses filtros ainda. Tente abrir mais os filtros.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {lista.map((p) => (
          <div key={p.id} className="glass overflow-hidden p-0">
            <Link href={`/p/${p.instagram}#midia-kit`} className="card m-3 block aspect-[4/3]">
              <FotoCard url={p.capa ? urlFoto(p.capa) : undefined} alt={p.nome} sizes="360px" />
              <span className="stk absolute left-3 top-3 text-sm">#{p.posicao} {p.categoria === "mulher" ? "Mulheres" : "Homens"}</span>
              {!p.disponivel && <span className="stk stk-w absolute right-3 top-3 text-xs">Agenda cheia</span>}
            </Link>
            <div className="space-y-2 px-4 pb-4">
              <div>
                <p className="disp text-3xl">{p.nome}</p>
                <p className="text-xs font-semibold">@{p.instagram} · {p.bairro}</p>
              </div>
              <p className="text-sm font-extrabold">
                {seguidoresBR(p.seguidores)} seguidores{" "}
                <span className={`stk ${p.seguidores_conferido ? "stk-v" : "stk-w"} ml-1 text-[10px]`}>
                  {p.seguidores_conferido ? "conferido" : "informado pelo perfil"}
                </span>
              </p>
              {!!p.nichos.length && <p className="text-xs font-bold">{p.nichos.map((n) => NICHOS[n]).join(" · ")}</p>}
              <ul className="grid grid-cols-2 gap-1 text-xs font-bold">
                {PRECOS.filter(([k]) => p[k] != null).map(([k, r]) => (
                  <li key={k} className="rounded-xl bg-white/15 px-2 py-1">{r}<br /><span className="text-base text-sol">{reais(p[k])}</span></li>
                ))}
              </ul>
              {p.aceita_permuta && <p className="text-xs font-bold">Aceita permuta</p>}
              {p.proposta_aberta ? (
                <Link href="/propostas" className="pill pill-sm po w-full">{p.proposta_aberta === "aceita" ? "Conversa aberta" : "Proposta enviada"}</Link>
              ) : (
                <Link href={`/p/${p.instagram}#midia-kit`} className="pill pill-sm pw w-full">Ver e mandar proposta</Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FormParceiro({ parceiro }: { parceiro: Parceiro | null }) {
  return (
    <form action={cadastrarParceiro} className="glass space-y-4 p-6">
      <p className="disp text-4xl">{parceiro ? "Editar cadastro" : "Cadastro de parceiro"}</p>
      <label className="lbl">Nome da marca, loja ou seu nome de promoter
        <input name="nome" required minLength={2} maxLength={60} defaultValue={parceiro?.nome} className="inp mt-1" />
      </label>
      <label className="lbl">Instagram
        <input name="instagram" required defaultValue={parceiro?.instagram} placeholder="@suamarca" className="inp mt-1" />
      </label>
      <label className="lbl">Você é
        <select name="tipo" required defaultValue={parceiro?.tipo ?? ""} className="inp mt-1">
          <option value="" disabled>Escolha</option>
          {Object.entries(TIPOS_PARCEIRO).map(([k, t]) => <option key={k} value={k}>{t.nome} (cadastro {t.texto})</option>)}
        </select>
      </label>
      <label className="lbl">WhatsApp com DDD
        <input name="whatsapp" required inputMode="tel" defaultValue={parceiro?.whatsapp} placeholder="71 99999-9999" className="inp mt-1" />
        <span className="mt-1 block text-xs font-semibold normal-case tracking-normal">Só a equipe vê, para confirmar que a marca é real. Não aparece para ninguém.</span>
      </label>
      <label className="lbl">Sobre (opcional)
        <textarea name="sobre" maxLength={300} rows={3} defaultValue={parceiro?.sobre ?? ""} placeholder="O que vocês fazem e que tipo de perfil procuram" className="inp mt-1" />
      </label>
      <p className="text-xs font-semibold">
        Ao se cadastrar você concorda em tratar os perfis com respeito, pagar o que combinar e nunca pedir dinheiro, senha ou fotos íntimas.
        Quem desrespeitar é suspenso sem devolução.
      </p>
      <button className="pill pw w-full">{parceiro ? "Salvar" : "Continuar para o pagamento →"}</button>
    </form>
  );
}
