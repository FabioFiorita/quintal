import { cn } from "cn";
import type { ClaimStatus } from "@porcelain/contracts/rules";

const fills: Record<ClaimStatus, string> = {
  proven: "bg-celadon",
  doubt: "bg-amber",
  stale: "bg-amber/45",
  unchecked: "",
};

export function Groove({ marks, label }: { marks: readonly ClaimStatus[]; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex h-2 gap-px overflow-hidden rounded-xs bg-groove"
    >
      {marks.map((mark, index) => (
        <span
          key={index}
          className={cn("h-full flex-1 transition-colors duration-500", fills[mark])}
        />
      ))}
    </div>
  );
}
