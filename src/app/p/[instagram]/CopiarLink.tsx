"use client";

import { useState } from "react";

export function CopiarLink({ url }: { url: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopiado(true);
        } catch {
          setCopiado(false);
        }
      }}
      className="mt-3 text-sm font-bold underline"
    >
      {copiado ? "Link copiado!" : "Copiar link para os stories"}
    </button>
  );
}
