import { useEffect, useEffectEvent, useRef } from "react";

export function useMountedIn(mount: ((element: HTMLElement) => void) | undefined, key: string) {
  const host = useRef<HTMLDivElement>(null);
  const mountIn = useEffectEvent((element: HTMLElement) => mount?.(element));
  const ready = mount !== undefined;
  useEffect(() => {
    const parent = host.current;
    if (!ready || parent === null) return;
    const element = document.createElement("div");
    parent.replaceChildren(element);
    mountIn(element);
    return () => {
      element.replaceChildren();
      element.remove();
    };
  }, [ready, key]);
  return host;
}
