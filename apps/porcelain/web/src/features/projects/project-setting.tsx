import { useUpdateProject } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { Segments } from "@/ui/segments.tsx";
import { SyncProblem } from "./sync-problem.tsx";

export function ProjectSetting({
  project: { id, name, repoPath, syncMode },
}: {
  project: Project;
}) {
  const { t } = useLanguage();
  const update = useUpdateProject(id);
  return (
    <div className="flex flex-col gap-2.5 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-40 flex-1">
          <h3 className="truncate font-sans text-sm font-semibold">{name}</h3>
          <p title={repoPath} className="truncate font-mono text-xs text-muted-foreground">
            {repoPath}
          </p>
        </div>
        <Segments
          label={t("settings.keep", { project: name })}
          value={update.isPending ? (update.variables.syncMode ?? syncMode) : syncMode}
          disabled={update.isPending}
          onChange={(next) => update.mutate({ syncMode: next })}
          options={[
            { value: "local_only", label: t("sync.local") },
            { value: "synced", label: t("sync.synced") },
          ]}
        />
      </div>
      <SyncProblem update={update} />
    </div>
  );
}
