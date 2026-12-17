import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-8 py-8 text-center">
      <h1 className="text-4xl font-black leading-tight sm:text-5xl">
        Quem tem mais <span className="text-amber-400">estilo</span> em Salvador?
      </h1>
      <p className="mx-auto max-w-md text-neutral-300">
        Escolha entre dois looks, ajude a montar o ranking da cidade e descubra perfis de Salvador para seguir.
      </p>
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Link href="/votar" className="rounded-full bg-amber-400 px-6 py-3 font-semibold text-neutral-950">
          Começar a votar
        </Link>
        <Link href="/ranking" className="rounded-full border border-neutral-700 px-6 py-3 font-semibold">
          Ver ranking
        </Link>
      </div>
      <div className="rounded-2xl border border-neutral-800 p-6">
        <h2 className="text-xl font-bold">Quer participar?</h2>
        <p className="mt-2 text-sm text-neutral-400">
          Cadastre seu perfil com seu Instagram e suas fotos. Depois da aprovação, você entra nos rankings e ganha seu link de voto para os stories.
        </p>
        <Link href="/perfil" className="mt-4 inline-block text-amber-400 underline">
          Criar meu perfil
        </Link>
      </div>
    </div>
  );
}
