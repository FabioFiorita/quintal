import type { ReactNode } from "react";

export function Shell({ banner, children }: { banner: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      {banner}
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
