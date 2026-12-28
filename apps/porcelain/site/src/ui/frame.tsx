import type { ReactNode } from "react";

const sizes = {
  workspace: "h-[clamp(580px,76dvh,680px)] bg-sunk",
  tall: "h-[560px] bg-paper",
  short: "h-[460px] bg-paper",
  recording: "h-[460px] bg-paper xl:h-[600px]",
} as const;

type FrameSize = keyof typeof sizes;

export function Frame({ size, children }: { size: FrameSize; children: ReactNode }) {
  return (
    <div
      className={`${sizes[size]} overflow-hidden rounded-2xl border border-edge shadow-[0_24px_60px_-40px] shadow-foreground/45 dark:shadow-none [&_.overscroll-contain]:overscroll-auto`}
    >
      {children}
    </div>
  );
}
