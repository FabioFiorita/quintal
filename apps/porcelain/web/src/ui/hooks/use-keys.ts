import { createContext, use, useEffect, useEffectEvent, type RefObject } from "react";

export const KeysWithin = createContext<RefObject<HTMLElement | null> | undefined>(undefined);

const typing =
  "input, textarea, select, [contenteditable], [role=menu], [role=dialog], [role=alertdialog]";

export function useKeys(keys: Readonly<Record<string, () => void>>) {
  const within = use(KeysWithin);
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    if (event.target instanceof Element && event.target.closest(typing)) return;
    if (within && !within.current?.contains(event.target as Node)) return;
    const act = keys[event.key.toLowerCase()];
    if (!act) return;
    event.preventDefault();
    act();
  });

  useEffect(() => {
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
}
