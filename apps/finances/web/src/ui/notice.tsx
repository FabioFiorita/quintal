import { useFinancesTranslation } from "@finances/i18n";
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
  const { t } = useFinancesTranslation();
  const style = tone ?? "neutral";
  return (
    <div className={`notice notice--${style}`} role={style === "error" ? "alert" : "status"}>
      {style !== "neutral" && <CircleAlert size={17} aria-hidden="true" />}
      <div>{children}</div>
      {onRetry && (
        <button type="button" className="retry-button" onClick={onRetry}>
          {t("app.retry")}
        </button>
      )}
    </div>
  );
}
