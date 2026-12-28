import { useEffect, useEffectEvent, type RefObject } from "react";

export function useRevealed({
  box,
  at,
  rowHeight,
  selected,
}: {
  box: RefObject<HTMLElement | null>;
  at: number;
  rowHeight: number;
  selected: string | undefined;
}) {
  const reveal = useEffectEvent(() => {
    const list = box.current;
    if (!list || at < 0) return;
    const top = (at - 1) * rowHeight;
    const bottom = (at + 3) * rowHeight;
    if (top < list.scrollTop) list.scrollTo({ top });
    else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: bottom - list.clientHeight });
    }
  });

  useEffect(() => {
    reveal();
  }, [selected]);
}
