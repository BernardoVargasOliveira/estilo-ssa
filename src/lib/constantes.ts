export const BAIRROS = [
  "Barra", "Ondina", "Rio Vermelho", "Amaralina", "Pituba", "Itaigara",
  "Caminho das Árvores", "Stiep", "Costa Azul", "Armação", "Patamares",
  "Piatã", "Itapuã", "Stella Maris", "Graça", "Vitória", "Canela",
  "Campo Grande", "Garcia", "Federação", "Brotas", "Imbuí", "Paralela",
  "Cabula", "Liberdade", "Comércio", "Pelourinho", "Santo Antônio",
  "Ribeira", "Bonfim", "Lauro de Freitas", "Outro",
] as const;

export const CATEGORIAS = {
  mulheres: { label: "Mulheres", valor: "mulher" },
  homens: { label: "Homens", valor: "homem" },
  misto: { label: "Misto", valor: null },
} as const;

export type ChaveCategoria = keyof typeof CATEGORIAS;

export function lerCategoria(v: string | undefined): ChaveCategoria {
  return v === "homens" || v === "mulheres" ? v : "misto";
}

export const BUCKET_FOTOS = "fotos";
