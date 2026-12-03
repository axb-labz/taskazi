import { newItem } from "./operations";
import { readImageFile } from "./whiteboard-image";
import type { WhiteboardItem } from "./whiteboard";

export function imageFiles(list: FileList | File[] | null | undefined): File[] {
  return [...(list ?? [])].filter((file) => file.type.startsWith("image/"));
}

export async function placeImages(
  files: File[],
  point: { x: number; y: number },
  displayItems: WhiteboardItem[],
  create: (item: WhiteboardItem) => Promise<void>,
): Promise<string> {
  let message = "";
  for (const [index, file] of files.entries()) {
    try {
      const image = await readImageFile(file);
      await create(
        newItem("image", { x: point.x + index * 24, y: point.y + index * 24, w: image.w, h: image.h }, displayItems, { src: image.src }),
      );
    } catch (error) {
      message = error instanceof Error ? error.message : "The image could not be placed";
    }
  }
  return message;
}
