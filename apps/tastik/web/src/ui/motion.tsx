import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { ReactNode } from "react";

export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", duration: 0.22, bounce: 0 }}>
      {children}
    </MotionConfig>
  );
}

export function SidePanel({
  open,
  label,
  className,
  children,
}: {
  open: boolean;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {open ? (
        <motion.aside
          key="side-panel"
          aria-label={label}
          className={className}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24, transition: { duration: 0.15, ease: "easeIn" } }}
        >
          {children}
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
