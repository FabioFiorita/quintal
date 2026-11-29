import { cn } from "cn";
import type { ReactNode } from "react";
import { SpinnerIcon } from "./icons.ts";
import { Surface } from "./surface.tsx";

export function Notice({
  state,
  inline,
  children,
}: {
  state: "loading" | "empty" | "error";
  inline?: boolean;
  children: ReactNode;
}) {
  const role = state === "error" ? "alert" : "status";
  if (inline)
    return (
      <p role={role} className="text-sm text-danger">
        {children}
      </p>
    );
  return (
    <Surface
      className={cn(
        "flex min-h-24 flex-wrap items-center gap-3 px-4 py-5 text-sm text-text-muted sm:px-5",
        state === "error" && "bg-danger-surface text-danger",
      )}
      role={role}
    >
      {state === "loading" && (
        <SpinnerIcon aria-hidden="true" size={17} className="motion-safe:animate-spin" />
      )}
      {children}
    </Surface>
  );
}
