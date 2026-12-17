const D = {
  votar: "M13 2 4 14h7l-1 8 9-12h-7l1-8z",
  ranking: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3",
  perto: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 12l6-6",
  papo: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  eu: "M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8M4 21a8 8 0 0 1 16 0",
  coroa: "M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z",
  maleta: "M3 8h18v12H3zM8 8V5h8v3M3 13h18",
  lista: "M4 6h16M4 12h16M4 18h10",
  vagas: "M4 4h16v12H8l-4 4V4zM8 9h8M8 12h5",
} as const;

export type NomeIcone = keyof typeof D;

export function Icone({ nome, tamanho = 20 }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={D[nome]} />
    </svg>
  );
}
