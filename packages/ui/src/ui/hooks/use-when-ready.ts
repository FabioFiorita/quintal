import { useEffect } from "react";

export function useWhenReady(key: string | undefined, run: (key: string) => void) {
  useEffect(() => {
    if (key !== undefined) run(key);
  }, [key]);
}
