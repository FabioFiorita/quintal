import { cn } from "cn";
import type { CSSProperties } from "react";

export function Blister({
  full,
  rows,
  label,
  className,
}: {
  full: number;
  rows: readonly (readonly number[])[];
  label: string;
  className?: string;
}) {
  const width = rows[0]?.reduce((sum, count) => sum + count, 0) ?? 0;
  const bubble = (at: number) =>
    at < full ? (
      <span
        key={at}
        className="size-3.5 rounded-full border border-b-2 border-black/20 bg-coral p-[2.5px]"
      >
        <span className="block size-1 rounded-full bg-white/70" />
      </span>
    ) : (
      <span
        key={at}
        className="size-3.5 animate-pop rounded-full border border-t-2 border-black/15 bg-cavity"
      />
    );
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("grid w-fit gap-1 rounded-xl border border-foil-edge bg-foil p-2", className)}
    >
      {rows.map((halves, row) => (
        <span key={row} className="flex gap-2.5">
          {halves.map((count, half) => (
            <span key={half} className="flex gap-1">
              {Array.from({ length: count }, (_, at) =>
                bubble(row * width + (half === 0 ? 0 : (halves[0] ?? 0)) + at),
              )}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

export function Level({ fraction, label }: { fraction: number; label: string }) {
  const level: CSSProperties & { "--level": string } = {
    "--level": `${Math.round(Math.min(Math.max(fraction, 0), 1) * 100)}%`,
  };
  return (
    <span
      role="img"
      aria-label={label}
      className="block h-3 overflow-hidden rounded-full bg-muted ring-1 ring-foreground/5"
    >
      <span
        className="block h-full w-(--level) rounded-full bg-coral transition-[width] duration-500 ease-(--ease-settle)"
        style={level}
      />
    </span>
  );
}
