import { cn } from "cn";
import { useState } from "react";

type Direction = "none" | "up" | "down";

export function RollingNumber({
  value,
  text,
  className,
}: {
  value: number;
  text: string;
  className?: string;
}) {
  const [shown, setShown] = useState<{ value: number; direction: Direction }>({
    value,
    direction: "none",
  });
  if (shown.value !== value) {
    setShown({ value, direction: value > shown.value ? "up" : "down" });
  }
  return (
    <span className={cn("inline-block overflow-clip", className)}>
      <span
        key={value}
        data-direction={shown.direction}
        className="inline-block data-[direction=down]:animate-roll-down data-[direction=up]:animate-roll-up"
      >
        {text}
      </span>
    </span>
  );
}
