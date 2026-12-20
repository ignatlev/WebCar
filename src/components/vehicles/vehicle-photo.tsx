import Image, { type ImageProps } from "next/image";

export function VehiclePhoto({ src, alt, ...rest }: Omit<ImageProps, "src"> & { src: string }) {
  return <Image src={src} alt={alt} unoptimized={src.startsWith("/api/uploads/")} {...rest} />;
}
