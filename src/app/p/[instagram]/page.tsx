import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
import { FotoCard } from "@/components/FotoCard";
import type { Foto, Perfil } from "@/lib/tipos";

type Props = { params: Promise<{ instagram: string }> };

async function carregar(instagram: string) {
  const supabase = await createClient();
  const { data: perfil } = await supabase
    .from("profiles")
    .select("*")
    .eq("instagram", instagram.toLowerCase())
    .eq("status", "aprovado")
    .maybeSingle<Perfil>();
  return { supabase, perfil };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { instagram } = await params;
  const { perfil } = await carregar(instagram);
  return { title: perfil ? `Vote em ${perfil.nome} · Estilo SSA` : "Estilo SSA" };
}

export default async function PaginaPerfil({ params }: Props) {
  const { instagram } = await params;
  const { supabase, perfil } = await carregar(instagram);
  if (!perfil) notFound();

  const { data: fotos } = await supabase.from("fotos").select("*").eq("profile_id", perfil.id).order("criado_em").returns<Foto[]>();
  const { count } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("status", "aprovado")
    .eq("categoria", perfil.categoria)
    .gt("rating", perfil.rating);
  const posicao = (count ?? 0) + 1;

  const capa = fotos?.[0];
  const rotulo = perfil.categoria === "mulher" ? "Mulheres" : "Homens";

  return (
    <div className="space-y-6">
      <div className="grid items-center gap-6 sm:grid-cols-2">
        <div className="card aspect-[3/4]" style={{ transform: "rotate(-2deg)", overflow: "visible" }}>
          <div className="absolute inset-0 overflow-hidden rounded-[24px]">
          <FotoCard url={capa && urlFoto(capa.caminho)} alt={perfil.nome} sizes="(max-width:640px) 100vw, 50vw" />
          </div>
          <div className="vs disp" style={{ left: "auto", right: -6, top: 24, width: 78, height: 78, fontSize: 30, transform: "rotate(12deg)" }}>
            #{posicao}
          </div>
        </div>
        <div className="text-center sm:text-left">
          <p className="stk text-sm">{perfil.bairro} · {rotulo}</p>
          <h1 className="disp glow mt-3 text-7xl sm:text-8xl">{perfil.nome}</h1>
          {perfil.bio && <p className="mt-2 text-lg font-semibold">{perfil.bio}</p>}
          <div className="mt-6 flex flex-col gap-3">
            <Link href={`/votar?foco=${perfil.id}`} className="pill pw">Votar em {perfil.nome} →</Link>
            <a href={`https://instagram.com/${perfil.instagram}`} target="_blank" rel="noopener noreferrer" className="pill po">
              Seguir @{perfil.instagram}
            </a>
          </div>
          <p className="mt-3 text-xs font-semibold opacity-85">{perfil.vitorias} vitórias · {perfil.rating} pts</p>
        </div>
      </div>
      {fotos && fotos.length > 1 && (
        <div className="grid grid-cols-3 gap-3">
          {fotos.slice(1).map((f, i) => (
            <div key={f.id} className={`card aspect-[3/4] ${i % 2 ? "r" : ""}`}>
              <FotoCard url={urlFoto(f.caminho)} alt={perfil.nome} sizes="33vw" />
            </div>
          ))}
        </div>
      )}
      <p className="text-center text-xs font-semibold">
        Viu algo errado? <a href="mailto:contato@estilossa.com.br?subject=Denúncia" className="underline">Denuncie este perfil</a>
      </p>
    </div>
  );
}
