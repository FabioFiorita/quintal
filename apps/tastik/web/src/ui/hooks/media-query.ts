import { useSyncExternalStore } from "react";

export const workspaceWidths = { sidebar: 768, inspector: 1024 } as const;

export function useMinWidth(pixels: number) {
  const query = `(min-width: ${pixels}px)`;
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
  );
}
