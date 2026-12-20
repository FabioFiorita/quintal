import { cn } from "cn";
import { CheckIcon, MinusIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RollingNumber } from "./rolling-number.tsx";

export function Tick({ done }: { done: boolean }) {
  return (
    <span
      className={cn(
        "grid size-5 shrink-0 place-content-center rounded-[6px] border border-input transition-colors duration-200 dark:bg-input/30",
        done && "border-primary bg-primary text-primary-foreground dark:bg-primary",
      )}
    >
      {done ? <CheckIcon key="check" className="size-3.5 animate-pop" strokeWidth={3} /> : null}
    </span>
  );
}

export function Name({ done = false, children }: { done?: boolean; children: ReactNode }) {
  return (
    <span className="flex-1 truncate" data-done={done ? "" : undefined}>
      <span
        className={cn(
          "bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-300 ease-(--ease-settle)",
          done && "bg-size-[100%_1.5px] text-muted-foreground",
        )}
      >
        {children}
      </span>
    </span>
  );
}

export function Count({
  value,
  text,
  pressed = false,
}: {
  value: number;
  text: string;
  pressed?: boolean;
}) {
  const button =
    "grid size-7 place-content-center rounded-md border border-border bg-input/30 transition-colors duration-200";
  return (
    <span className="flex items-center gap-1">
      <span className={button}>
        <MinusIcon className="size-3.5" />
      </span>
      <span className="w-9 text-center font-semibold tabular-nums">
        <RollingNumber value={value} text={text} />
      </span>
      <span className={cn(button, pressed && "border-primary bg-primary/15 text-selected")}>
        <PlusIcon className="size-3.5" />
      </span>
    </span>
  );
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <li
      className={cn(
        "flex min-h-11 items-center gap-2.5 border-b border-border py-1 text-[15px] last:border-b-0",
        className,
      )}
    >
      {children}
    </li>
  );
}

export function Panel({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-card px-4 pt-3 pb-2 text-card-foreground ring-1 ring-foreground/10",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 pb-1">
        <p className="font-heading text-base font-semibold tracking-tight">{title}</p>
        {aside ? <p className="text-xs text-muted-foreground">{aside}</p> : null}
      </div>
      {children}
    </div>
  );
}
