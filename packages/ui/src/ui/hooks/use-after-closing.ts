import { useEffect, useEffectEvent, useRef } from "react";

export function useAfterClosing(open: boolean, run: () => void) {
  const wasOpen = useRef(open);
  const closed = useEffectEvent(run);
  useEffect(() => {
    if (wasOpen.current && !open) closed();
    wasOpen.current = open;
  }, [open]);
}
