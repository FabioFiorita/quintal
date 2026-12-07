import { useEffect } from "react";

export function useOnOpening(open: boolean, run: () => void) {
  useEffect(() => {
    if (open) run();
  }, [open]);
}
