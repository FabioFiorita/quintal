import { cn } from "cn";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Button } from "@quintal/ui/web";
import { useBeats } from "./beats.ts";
import { useShowLatest } from "./hooks/use-show-latest.ts";
import { LoaderCircleIcon } from "./icons.ts";
import { Tally } from "./tally.tsx";

export function Conversation({ children, changes }: { children: ReactNode; changes: string }) {
  const latest = useShowLatest(changes);
  return (
    <div className="-mx-1 max-h-[55dvh] min-h-40 overflow-y-auto overscroll-contain px-1">
      <div ref={latest} className="grid gap-3 pb-1">
        {children}
      </div>
    </div>
  );
}

export function FromApp({ marked, children }: { marked?: boolean; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2">
      <div className="pt-2.5">{marked ? <Tally count={5} className="h-4" /> : null}</div>
      <div>{children}</div>
    </div>
  );
}

const bubble = "w-fit max-w-full rounded-2xl px-3.5 py-2 text-sm/relaxed break-words";

export function AppBubble({ children }: { children: string }) {
  return (
    <FromApp marked>
      <p role="status" className={cn(bubble, "rounded-tl-sm bg-muted")}>
        {children}
      </p>
    </FromApp>
  );
}

export function PersonBubble({ children }: { children: string }) {
  return (
    <p
      className={cn(
        bubble,
        "max-w-[85%] justify-self-end rounded-br-sm bg-primary text-primary-foreground",
      )}
    >
      {children}
    </p>
  );
}

export function ThinkingBubble({
  title,
  steps,
  expected,
}: {
  title: string;
  steps: readonly string[];
  expected: number;
}) {
  const step = useBeats(steps.length - 1, expected / Math.max(steps.length - 1, 1));
  return (
    <FromApp marked>
      <div role="status" className="grid gap-2.5 rounded-2xl rounded-tl-sm bg-muted px-3.5 py-3">
        <p className="text-sm font-medium">{title}</p>
        <div
          role="progressbar"
          aria-label={title}
          className="h-2 overflow-hidden rounded-full bg-background"
        >
          <motion.div
            className="h-full rounded-full bg-selected"
            initial={{ width: "0%" }}
            animate={{ width: "94%" }}
            transition={{ duration: (expected * 2) / 1000, ease: "easeOut" }}
          />
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin text-selected" aria-hidden="true" />
          {steps[step] ?? title}
        </p>
      </div>
    </FromApp>
  );
}

export interface ChatAnswer {
  readonly label: string;
  readonly onClick: () => void;
}

export function ChatAnswers({ answers }: { answers: readonly ChatAnswer[] }) {
  return (
    <FromApp>
      <div className="flex flex-wrap gap-2">
        {answers.map(({ label, onClick }) => (
          <Button
            key={label}
            type="button"
            variant="outline"
            className="h-auto min-h-8 max-w-full shrink py-1.5 text-left whitespace-normal"
            onClick={onClick}
          >
            {label}
          </Button>
        ))}
      </div>
    </FromApp>
  );
}
