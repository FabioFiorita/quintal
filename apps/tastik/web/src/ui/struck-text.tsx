import { cn } from "cn";
import type { ReactNode } from "react";

export function StruckText({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-300 ease-(--ease-settle) group-data-done:bg-size-[100%_1.5px] group-data-done:text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
