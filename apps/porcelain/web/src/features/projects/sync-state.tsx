import { useIsUpdating, type useUpdateProject } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";

export function SyncState({
  project,
  update,
}: {
  project: Project;
  update: ReturnType<typeof useUpdateProject>;
}) {
  const { t } = useLanguage();
  if (useIsUpdating(project.id)) {
    return project.cloudCopy ? (
      <p role="status" className="text-sm text-muted-foreground">
        {t("sync.removing")}
      </p>
    ) : null;
  }
  if (!update.isError) return null;
  return (
    <Notice
      action={
        <Button compact onClick={() => update.mutate(update.variables)}>
          {t("app.retry")}
        </Button>
      }
    >
      {project.syncMode === "synced" ? (
        <span className="block font-semibold">{t("sync.stillSynced")}</span>
      ) : null}
      <Failure error={update.error} />
    </Notice>
  );
}
