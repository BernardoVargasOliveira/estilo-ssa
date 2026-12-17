import Image from "next/image";

export function Avatar({ url, alt, size = 48 }: { url?: string; alt: string; size?: number }) {
  return (
    <div className="relative flex-none overflow-hidden rounded-full border-2 border-white" style={{ width: size, height: size }}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-sol to-rosa" />
      )}
    </div>
  );
}
