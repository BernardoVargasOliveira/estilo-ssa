import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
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

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-black">{perfil.nome}</h1>
        <p className="text-neutral-400">{perfil.bairro} · #{posicao} em {perfil.categoria === "mulher" ? "Mulheres" : "Homens"}</p>
        {perfil.bio && <p className="mt-2 text-neutral-300">{perfil.bio}</p>}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href={`/votar?foco=${perfil.id}`} className="rounded-full bg-amber-400 px-6 py-3 text-center font-semibold text-neutral-950">
          Votar em duelo
        </Link>
        <a
          href={`https://instagram.com/${perfil.instagram}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full border border-neutral-700 px-6 py-3 text-center font-semibold"
        >
          Seguir @{perfil.instagram}
        </a>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {fotos?.map((f) => (
          <div key={f.id} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-neutral-900">
            <Image src={urlFoto(f.caminho)} alt={perfil.nome} fill sizes="(max-width:640px) 50vw, 33vw" className="object-cover" />
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-neutral-500">
        Viu algo errado? <a href="mailto:contato@estilossa.com.br?subject=Denúncia" className="underline">Denuncie este perfil</a>
      </p>
    </div>
  );
}
