import Image from "next/image";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { urlFoto } from "@/lib/fotos";
import type { Foto, Perfil } from "@/lib/tipos";

async function mudarStatus(formData: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("definir_status", { p_profile: String(formData.get("id")), p_status: String(formData.get("status")) });
  revalidatePath("/admin");
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const filtro = s ?? "pendente";
  const supabase = await createClient();
  const { data: ehAdmin } = await supabase.rpc("is_admin");
  if (!ehAdmin) notFound();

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
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin</h1>
      <nav className="flex gap-3 text-sm">
        {["pendente", "aprovado", "rejeitado", "suspenso"].map((x) => (
          <a key={x} href={`/admin?s=${x}`} className={x === filtro ? "font-bold text-amber-400" : "underline"}>{x}</a>
        ))}
      </nav>
      {!perfis?.length && <p className="text-neutral-400">Nada aqui.</p>}
      {perfis?.map((p) => (
        <div key={p.id} className="space-y-3 rounded-xl border border-neutral-800 p-4">
          <div>
            <div className="font-semibold">{p.nome} · {p.categoria} · {p.bairro}</div>
            <a href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noopener noreferrer" className="text-sm text-amber-400 underline">
              @{p.instagram}
            </a>
            <div className="text-xs text-neutral-400">Nascimento declarado: {p.nascimento}</div>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {fotos?.filter((f) => f.profile_id === p.id).map((f) => (
              <div key={f.id} className="relative h-40 w-28 shrink-0 overflow-hidden rounded-lg bg-neutral-900">
                <Image src={urlFoto(f.caminho)} alt="" fill sizes="112px" className="object-cover" />
              </div>
            ))}
          </div>
          <div className="flex gap-2 text-sm">
            {[["aprovado", "Aprovar"], ["rejeitado", "Rejeitar"], ["suspenso", "Suspender"]].map(([st, label]) =>
              st === filtro ? null : (
                <form key={st} action={mudarStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="status" value={st} />
                  <button className="rounded-full border border-neutral-700 px-3 py-1">{label}</button>
                </form>
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
