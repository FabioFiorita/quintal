import type { CSSProperties } from "react";

interface ComparisonRow {
  readonly name: string;
  readonly value: string;
  readonly unit: string;
  readonly current: boolean;
}

const amount = (value: string) => Number.parseFloat(value.replace(/[^\d.]/g, "")) || 0;

export function Comparison({ rows }: { rows: readonly ComparisonRow[] }) {
  const largest = Math.max(1, ...rows.map(({ value }) => amount(value)));
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3">
      {rows.map(({ name, value, unit, current }) => {
        const length: CSSProperties & { "--length": string } = {
          "--length": `${(amount(value) / largest) * 72}%`,
        };
        return (
          <div key={name} className="contents">
            <dt className={current ? "font-semibold" : "text-muted-foreground"}>{name}</dt>
            <dd className="flex items-center gap-2.5" style={length}>
              <span
                aria-hidden="true"
                className={`h-6 w-(--length) rounded-r-sm ${current ? "bg-foreground" : "bg-edge"}`}
              />
              <span className={current ? "font-semibold tabular-nums" : "tabular-nums"}>
                {value} {unit}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
