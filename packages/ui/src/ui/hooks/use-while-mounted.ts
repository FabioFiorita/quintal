import { useEffect } from "react";

export function useWhileMounted(start: () => () => void) {
  useEffect(() => start(), []);
}
