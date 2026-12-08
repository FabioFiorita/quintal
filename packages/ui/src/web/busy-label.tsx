import type { ReactNode } from "react";
import { LoaderCircleIcon } from "lucide-react";

export function BusyLabel({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <span className="relative inline-grid place-items-center">
      <span className={`inline-flex items-center gap-1.5 ${busy ? "opacity-0" : ""}`}>
        {children}
      </span>
      {busy ? <LoaderCircleIcon aria-hidden="true" className="absolute animate-spin" /> : null}
    </span>
  );
}
