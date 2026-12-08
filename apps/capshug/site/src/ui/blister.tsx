import { cn } from "cn";
import type { CSSProperties } from "react";

export function Blister({
  full,
  popped,
  label,
  className,
}: {
  full: number;
  popped: number;
  label: string;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "grid w-fit grid-cols-10 gap-1 rounded-xl border border-foil-edge bg-foil p-2",
        className,
      )}
    >
      {Array.from({ length: full + popped }, (_, index) =>
        index < full ? (
          <span
            key={index}
            className="size-3.5 rounded-full border border-b-2 border-black/20 bg-coral p-[2.5px]"
          >
            <span className="block size-1 rounded-full bg-white/70" />
          </span>
        ) : (
          <span
            key={index}
            className="size-3.5 animate-pop rounded-full border border-t-2 border-black/15 bg-cavity"
          />
        ),
      )}
    </span>
  );
}

export function Level({ fraction, label }: { fraction: number; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="block h-3 overflow-hidden rounded-full bg-muted ring-1 ring-foreground/5"
    >
      <span
        className="block h-full w-(--level) rounded-full bg-coral transition-[width] duration-500 ease-(--ease-settle)"
        style={
          { "--level": `${Math.round(Math.min(Math.max(fraction, 0), 1) * 100)}%` } as CSSProperties
        }
      />
    </span>
  );
}
