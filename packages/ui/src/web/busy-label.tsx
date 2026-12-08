import type { ReactNode } from "react";
import { LoaderCircleIcon } from "lucide-react";

export function BusyLabel({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <span className="relative inline-grid place-items-center">
      <span className={busy ? "opacity-0" : undefined}>{children}</span>
      {busy ? <LoaderCircleIcon aria-hidden="true" className="absolute animate-spin" /> : null}
    </span>
  );
}
