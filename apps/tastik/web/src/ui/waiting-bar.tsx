import { motion } from "motion/react";

export function WaitingBar({ label, expected }: { label: string; expected: number }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className="h-2 overflow-hidden rounded-full bg-muted"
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
