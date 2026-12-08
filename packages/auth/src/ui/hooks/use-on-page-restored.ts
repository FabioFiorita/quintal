import { useEffect } from "react";

export function useOnPageRestored(restored: () => void) {
  useEffect(() => {
    const listener = (event: PageTransitionEvent) => {
      if (event.persisted) restored();
    };
    window.addEventListener("pageshow", listener);
    return () => window.removeEventListener("pageshow", listener);
  }, [restored]);
}
