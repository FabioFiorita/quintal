import { cn } from "cn";
import { motion } from "motion/react";

export function WaitingBar({
  label,
  expected,
  onMuted,
}: {
  label: string;
  expected: number;
  onMuted?: boolean;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className={cn("h-2 overflow-hidden rounded-full", onMuted ? "bg-background" : "bg-muted")}
    >
      <motion.div
        className="h-full rounded-full bg-selected"
        initial={{ width: "0%" }}
        animate={{ width: "94%" }}
        transition={{ duration: (expected * 2) / 1000, ease: "easeOut" }}
      />
    </div>
  );
}
