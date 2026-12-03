import type { ReactNode } from "react";

export function Notice({ tone, children }: { tone: "status" | "alert"; children: ReactNode }) {
  return (
    <div
      role={tone}
      className="grid justify-items-start gap-3 rounded-card bg-card p-5 text-text-quiet ring-1 ring-hairline"
    >
      {children}
    </div>
  );
}
