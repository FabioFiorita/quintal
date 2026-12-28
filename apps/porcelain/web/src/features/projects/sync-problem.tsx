import type { useUpdateProject } from "@porcelain/client";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";

export function SyncProblem({ update }: { update: ReturnType<typeof useUpdateProject> }) {
  const { t } = useLanguage();
  if (!update.isError) return null;
  return (
    <Notice
      action={
        <Button compact onClick={() => update.mutate(update.variables)}>
          {t("app.retry")}
        </Button>
      }
    >
      {update.variables.syncMode === "local_only" ? (
        <span className="block font-semibold">{t("sync.stillSynced")}</span>
      ) : null}
      <Failure error={update.error} />
    </Notice>
  );
}
