import { fitImage } from "./whiteboard";

export async function readImageFile(file: File): Promise<{ src: string; w: number; h: number }> {
  if (!file.type.startsWith("image/")) throw new Error("Only image files can be placed on the whiteboard");
  const bitmap = await createImageBitmap(file);
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    for (const maxSide of [1600, 1024, 720]) {
      const scale = Math.min(1, maxSide / longest);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image could not be prepared");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const keepsAlpha = file.type === "image/png" || file.type === "image/webp" || file.type === "image/gif";
      const src = keepsAlpha ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.88);
      if (src.length <= 1_500_000) {
        const size = fitImage(canvas.width, canvas.height);
        return { src, ...size };
      }
    }
    throw new Error("This image is too large to place, even after scaling it down");
  } finally {
    bitmap.close();
  }
}
