import { useLiveUpdates } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";
import { UnplugIcon } from "@/ui/icons.ts";

export function LiveNote() {
  const { t } = useLanguage();
  const connection = useLiveUpdates();
  return (
    <span role="status" className="flex shrink-0 items-center gap-1.5 text-xs text-amber-ink">
      {connection === "lost" ? (
        <>
          <UnplugIcon aria-hidden="true" className="size-3.5" />
          {t("connection.lost")}
        </>
      ) : null}
    </span>
  );
}
