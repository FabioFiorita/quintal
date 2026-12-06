import { useEffect, useRef } from "react";

export function useAfterClosing(open: boolean, run: () => void) {
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) run();
    wasOpen.current = open;
  }, [open]);
}
