import { useEffect, useEffectEvent, useRef, useState } from "react";

export function useMountedIn(mount: ((element: HTMLElement) => void) | undefined, key: string) {
  const host = useRef<HTMLDivElement>(null);
  const [drawnKey, setDrawnKey] = useState<string>();
  const mountIn = useEffectEvent((element: HTMLElement) => mount?.(element));
  const ready = mount !== undefined;
  useEffect(() => {
    const parent = host.current;
    if (!ready || parent === null) return;
    const element = document.createElement("div");
    parent.replaceChildren(element);
    const drawn = new MutationObserver(() => {
      drawn.disconnect();
      setDrawnKey(key);
    });
    drawn.observe(element, { childList: true });
    mountIn(element);
    return () => {
      drawn.disconnect();
      element.replaceChildren();
      element.remove();
    };
  }, [ready, key]);
  return { host, drawn: drawnKey === key };
}
