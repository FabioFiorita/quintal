import { thumbnailSide, thumbnailType, type Thumbnailer } from "./domain.ts";

export function cloudflareThumbnails(images: ImagesBinding): Thumbnailer {
  return {
    async thumbnail(image) {
      const result = await images
        .input(image)
        .transform({ width: thumbnailSide, height: thumbnailSide, fit: "cover" })
        .output({ format: thumbnailType, quality: 80 });
      if (result.contentType() !== thumbnailType) {
        throw new Error(`Cloudflare Images answered ${result.contentType()}.`);
      }
      return new Response(result.image()).arrayBuffer();
    },
  };
}
