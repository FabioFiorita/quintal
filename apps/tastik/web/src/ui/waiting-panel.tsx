import { motion, useReducedMotion } from "motion/react";
import { useBeats } from "./beats.ts";
import { LoaderCircleIcon } from "./icons.ts";

function ScanLine() {
  if (useReducedMotion() === true) return null;
  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-x-0 -mt-5 flex h-10 items-center bg-selected/20"
      initial={{ top: "0%" }}
      animate={{ top: "100%" }}
      transition={{ duration: 1.5, ease: "easeInOut", repeat: Infinity, repeatType: "mirror" }}
    >
      <div className="h-1 w-full bg-selected" />
    </motion.div>
  );
}

export function WaitingPanel({
  sentence,
  title,
  steps,
  expected,
}: {
  sentence: string;
  title: string;
  steps: readonly string[];
  expected: number;
}) {
  const step = useBeats(steps.length - 1, expected / 2);
  return (
    <div className="grid gap-6">
      <div className="relative overflow-hidden rounded-xl border bg-card px-5 py-8 text-center">
        <ScanLine />
        <p className="relative line-clamp-6 font-medium break-words">{sentence}</p>
      </div>
      <div className="grid gap-3 text-center" role="status">
        <p className="text-lg font-semibold">{title}</p>
        <div
          role="progressbar"
          aria-label={title}
          className="h-2.5 overflow-hidden rounded-full bg-muted"
        >
          <motion.div
            className="h-full rounded-full bg-selected"
            initial={{ width: "0%" }}
            animate={{ width: "94%" }}
            transition={{ duration: (expected * 2) / 1000, ease: "easeOut" }}
          />
        </div>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin text-selected" aria-hidden="true" />
          {steps[step] ?? title}
        </p>
      </div>
    </div>
  );
}
