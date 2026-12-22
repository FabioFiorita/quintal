import type { ComponentProps } from "react";

export function BlobImage({
  blob,
  alt,
  ...image
}: Omit<ComponentProps<"img">, "src" | "ref"> & { blob: Blob; alt: string }) {
  function show(element: HTMLImageElement | null) {
    if (element === null) return;
    const url = URL.createObjectURL(blob);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }
  return <img ref={show} alt={alt} {...image} />;
}
