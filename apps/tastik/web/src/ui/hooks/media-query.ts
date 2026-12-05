import { useSyncExternalStore } from "react";

export const workspaceWidths = { sidebar: 768, inspector: 1024 } as const;

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
  );
}

export function useMinWidth(pixels: number) {
  return useMediaQuery(`(min-width: ${pixels}px)`);
}

export function useCoarsePointer() {
  return useMediaQuery("(pointer: coarse)");
}
