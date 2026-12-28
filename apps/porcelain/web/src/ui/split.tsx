import { cn } from "cn";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

const [least, most] = [34, 62];
const clamp = (share: number) => Math.min(most, Math.max(least, share));

export function Split({
  label,
  left,
  right,
}: {
  label: string;
  left: ReactNode;
  right: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [share, setShare] = useState(45);
  const [dragging, setDragging] = useState(false);
  const width: CSSProperties & { "--share": string } = { "--share": `${share}%` };

  const drag = (event: PointerEvent) => {
    const bounds = stage.current?.getBoundingClientRect();
    if (!dragging || !bounds) return;
    setShare(clamp(((event.clientX - bounds.left) / bounds.width) * 100));
  };

  return (
    <div
      ref={stage}
      style={width}
      className={cn("flex h-full", dragging && "select-none [&_iframe]:pointer-events-none")}
    >
      <div className="h-full w-(--share) shrink-0">{left}</div>
      <input
        type="range"
        aria-label={label}
        min={least}
        max={most}
        value={Math.round(share)}
        onChange={(event) => setShare(Number(event.currentTarget.value))}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={drag}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className="w-2 shrink-0 cursor-col-resize appearance-none rounded-full bg-transparent transition-colors outline-none hover:bg-edge/60 focus-visible:bg-edge [&::-moz-range-thumb]:opacity-0 [&::-webkit-slider-thumb]:opacity-0"
      />
      <div className="h-full flex-1">{right}</div>
    </div>
  );
}
