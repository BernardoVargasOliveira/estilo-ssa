"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { areaDaRota, type Area } from "@/lib/areas";
import { Icone, type NomeIcone } from "./Icone";

type Item = { href: string; rotulo: string; icone: NomeIcone; area: Area; badge?: number };

export function Moldura({
  logado,
  parceiro,
  avisos,
  children,
}: {
  logado: boolean;
  parceiro: boolean;
  avisos: number;
  children: React.ReactNode;
}) {
  const caminho = usePathname() || "/";
  const area = areaDaRota(caminho);

  const itens: Item[] = parceiro
    ? [
        { href: "/marcas", rotulo: "Catálogo", icone: "maleta", area: "marcas" },
        { href: "/propostas", rotulo: "Propostas", icone: "papo", area: "marcas", badge: avisos },
        { href: "/marcas/oportunidades", rotulo: "Vagas", icone: "vagas", area: "marcas" },
        { href: "/ranking", rotulo: "Ranking", icone: "ranking", area: "ranking" },
        { href: "/marcas/conta", rotulo: "Eu", icone: "eu", area: "marcas" },
      ]
    : [
        { href: "/votar", rotulo: "Votar", icone: "votar", area: "votar" },
        { href: "/ranking", rotulo: "Ranking", icone: "ranking", area: "ranking" },
        { href: "/perto", rotulo: "Perto", icone: "perto", area: "perto" },
        { href: "/conversas", rotulo: "Papo", icone: "papo", area: "papo", badge: avisos },
        { href: logado ? "/perfil" : "/entrar", rotulo: logado ? "Eu" : "Entrar", icone: "eu", area: "perfil" },
      ];

  // Só o item que mais combina com a rota fica aceso (ex.: /marcas/oportunidades acende Vagas, não Catálogo)
  const casa = (i: Item) => caminho === i.href || caminho.startsWith(i.href + "/");
  const melhor = itens.filter(casa).sort((a, b) => b.href.length - a.href.length)[0];
  const ativo = (i: Item) => (melhor ? melhor === i : !parceiro && i.area === area && area !== "marcas");

  return (
    <div data-area={area} className="moldura">
      <header className="topo">
        <nav className="wrap flex items-center gap-2 py-2 text-[13px] font-bold sm:gap-3 sm:text-sm" aria-label="Topo">
          <Link href="/" className="disp mr-auto text-2xl sm:text-3xl">
            Estilo <span className="text-sol">SSA</span>
            {parceiro && <span className="ml-2 align-middle font-sans text-[11px] tracking-widest opacity-80">PARA MARCAS</span>}
          </Link>
          <span className="hidden items-center gap-1 sm:flex">
            {itens.slice(0, 4).map((i) => (
              <Link key={i.href} href={i.href} data-alvo={i.area} aria-current={ativo(i) ? "page" : undefined} className="aba">
                <Icone nome={i.icone} tamanho={16} />
                {i.rotulo}
                {!!i.badge && <span className="badge">{i.badge > 99 ? "99+" : i.badge}</span>}
              </Link>
            ))}
          </span>
          {!parceiro && (
            <Link href="/vip" aria-label="Plano VIP" className="coroa">
              <Icone nome="coroa" />
            </Link>
          )}
          <Link href={parceiro ? "/marcas/conta" : logado ? "/perfil" : "/entrar"} className="pill pill-sm pw hidden sm:inline-block">
            {parceiro ? "Minha conta" : logado ? "Meu perfil" : "Entrar"}
          </Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="rodape wrap pb-28 pt-6 text-center text-xs font-bold uppercase tracking-widest sm:pb-10">
        Só participa quem se cadastra, 18+ · <Link href="/marcas" className="underline">Para marcas e promoters</Link> · <Link href="/termos" className="underline">Termos</Link>
      </footer>
      <nav className="menu-baixo sm:hidden" aria-label="Menu principal">
        {itens.map((i) => {
          const on = ativo(i);
          return (
            <Link key={i.href} href={i.href} data-alvo={i.area} aria-current={on ? "page" : undefined} aria-label={on ? undefined : i.rotulo} className={on ? "mb-item mb-on" : "mb-item"}>
              <Icone nome={i.icone} />
              {on && <span>{i.rotulo}</span>}
              {!on && !!i.badge && <i className="mb-ponto" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
