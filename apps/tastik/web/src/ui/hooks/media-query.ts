import { useMediaQuery } from "@quintal/ui/web";

export const workspaceWidths = { sidebar: 768, inspector: 1024 } as const;

export function useMinWidth(pixels: number) {
  return useMediaQuery(`(min-width: ${pixels}px)`);
}

export function useCoarsePointer() {
  return useMediaQuery("(pointer: coarse)");
}
