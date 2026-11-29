import type { ReactNode } from "react";
import { CircleAlert } from "./icons.ts";

export function Notice({
  children,
  tone,
  onRetry,
}: {
  children: ReactNode;
  tone?: "neutral" | "warning" | "error";
  onRetry?: () => void;
}) {
  const style = tone ?? "neutral";
  return (
    <div className={`notice notice--${style}`} role={style === "error" ? "alert" : "status"}>
      {style !== "neutral" && <CircleAlert size={17} aria-hidden="true" />}
      <div>{children}</div>
      {onRetry && (
        <button type="button" className="retry-button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
