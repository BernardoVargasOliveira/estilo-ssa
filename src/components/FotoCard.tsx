import Image from "next/image";

// Foto do perfil ou um degradê quando ainda não há foto.
export function FotoCard({ url, alt, sizes }: { url?: string; alt: string; sizes: string }) {
  if (url) return <Image src={url} alt={alt} fill sizes={sizes} className="object-cover" />;
  return <div className="absolute inset-0 bg-gradient-to-br from-sol to-rosa" aria-hidden />;
}
