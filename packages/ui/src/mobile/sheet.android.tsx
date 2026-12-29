import { DrawnSheet } from "./drawn-sheet.tsx";
import type { SheetProps } from "./sheet.types.ts";

export function Sheet({ locked = false, onClose, ...sheet }: SheetProps) {
  return <DrawnSheet {...sheet} onClose={locked ? () => undefined : onClose} />;
}
