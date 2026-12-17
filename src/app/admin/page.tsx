import Image from "next/image";
import { notFound, redirect } from "next/navigation";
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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=/admin");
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
    <div className="wrap max-w-3xl space-y-6 py-8">
      <h1 className="disp glow text-6xl">Admin</h1>
      <nav className="flex flex-wrap gap-2">
        {["pendente", "aprovado", "rejeitado", "suspenso"].map((x) => (
          <a key={x} href={`/admin?s=${x}`} className={`chip ${x === filtro ? "chip-on" : "chip-off"}`}>{x}</a>
        ))}
      </nav>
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
