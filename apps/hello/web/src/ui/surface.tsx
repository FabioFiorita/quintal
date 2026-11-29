import { cn } from "cn";
import type { ComponentProps } from "react";

export function Surface({ className, ...props }: ComponentProps<"div">) {
  return (
    <div {...props} className={cn("rounded-2xl border border-border bg-surface", className)} />
  );
}
