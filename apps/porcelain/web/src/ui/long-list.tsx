import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRevealed } from "./hooks/use-revealed.ts";

const rowHeight = 36;
const step = 20;
const most = 120;

export function LongList<Item>({
  label,
  items,
  keyOf,
  selected,
  children,
}: {
  label: string;
  items: readonly Item[];
  keyOf: (item: Item) => string;
  selected: string | undefined;
  children: (item: Item) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [passed, setPassed] = useState(0);
  const first = Math.max(0, Math.min(passed - step, items.length - most));
  const last = Math.min(items.length, first + most);
  const around = {
    "--above": `${first * rowHeight}px`,
    "--below": `${(items.length - last) * rowHeight}px`,
  } as CSSProperties;

  const at = items.findIndex((item) => keyOf(item) === selected);
  useRevealed({ box, at, rowHeight, selected });

  return (
    <div
      ref={box}
      onScroll={({ currentTarget }) =>
        setPassed(Math.floor(currentTarget.scrollTop / rowHeight / step) * step)
      }
      className="h-full overflow-y-auto overscroll-contain px-2 wide:px-3"
    >
      <ul aria-label={label} style={around} className="mt-1 mb-4 pt-(--above) pb-(--below)">
        {items.slice(first, last).map((item) => (
          <li key={keyOf(item)} className="h-9">
            {children(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
