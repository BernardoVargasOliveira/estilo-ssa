// Cada área do app tem um "clima" visual próprio (cores definidas em globals.css, em [data-area=...]).
export type Area = "inicio" | "votar" | "ranking" | "perto" | "papo" | "perfil" | "vip" | "marcas" | "admin";

const PREFIXOS: [string, Area][] = [
  ["/votar", "votar"],
  ["/ranking", "ranking"],
  ["/perto", "perto"],
  ["/conversas", "papo"],
  ["/perfil", "perfil"],
  ["/p/", "perfil"],
  ["/vip", "vip"],
  ["/sugestoes", "vip"],
  ["/oportunidades", "vip"],
  ["/marcas", "marcas"],
  ["/propostas", "marcas"],
  ["/admin", "admin"],
];

export function areaDaRota(caminho: string): Area {
  for (const [p, a] of PREFIXOS) if (caminho === p || caminho.startsWith(p.endsWith("/") ? p : p + "/")) return a;
  return "inicio";
}
