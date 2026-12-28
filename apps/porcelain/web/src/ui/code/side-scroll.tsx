import type { CSSProperties, ReactNode, UIEvent } from "react";

const halves = "[data-half]";
const width = "min-w-[calc(var(--columns)*1ch+4.5rem)]";
const font = "font-mono text-xs wide:text-code";

function moveTogether({ currentTarget, target }: UIEvent<HTMLElement>) {
  if (!(target instanceof HTMLElement) || !target.matches(halves)) return;
  for (const half of currentTarget.querySelectorAll(halves)) {
    if (half.scrollLeft !== target.scrollLeft) half.scrollLeft = target.scrollLeft;
  }
}

export function SideScroll({ columns, children }: { columns: number; children: ReactNode }) {
  const size = { "--columns": columns } as CSSProperties;
  return (
    <div style={size} onScrollCapture={moveTogether}>
      {children}
    </div>
  );
}

export function Halves({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid grid-cols-2 divide-x">
      {[left, right].map((lines, side) => (
        <div
          key={side}
          data-half
          className="[scrollbar-width:none] overflow-x-auto overflow-y-hidden"
        >
          <div className={`w-max min-w-full ${font}`}>
            <div className={width}>{lines}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function HalfScrollbars() {
  return (
    <div aria-hidden="true" className="sticky bottom-0 grid grid-cols-2 bg-paper">
      {["left", "right"].map((side) => (
        <div key={side} data-half tabIndex={-1} className="overflow-x-auto overflow-y-hidden">
          <div className={font}>
            <div className={`h-px ${width}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
