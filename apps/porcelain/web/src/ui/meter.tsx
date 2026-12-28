import type { CSSProperties } from "react";

export function Meter({ value, most, label }: { value: number; most: number; label: string }) {
  const share = { "--share": `${most === 0 ? 0 : (value / most) * 100}%` } as CSSProperties;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={most}
      aria-valuenow={value}
      className="h-2 overflow-hidden rounded-xs bg-groove"
    >
      <div
        style={share}
        className="h-full w-(--share) rounded-r-xs bg-celadon transition-[width] duration-300 ease-settle"
      />
    </div>
  );
}
