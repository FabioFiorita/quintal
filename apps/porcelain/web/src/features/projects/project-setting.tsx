import { useIsUpdating, useUpdateProject } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { FolderPath } from "@/ui/folder-path.tsx";
import { Segments } from "@/ui/segments.tsx";
import { SyncState } from "./sync-state.tsx";

export function ProjectSetting({ project }: { project: Project }) {
  const { id, name, repoPath, syncMode } = project;
  const { t } = useLanguage();
  const update = useUpdateProject(id);
  const updating = useIsUpdating(id);
  return (
    <div className="flex flex-col gap-2.5 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-40 flex-1">
          <h3 className="truncate font-sans text-sm font-semibold">{name}</h3>
          <FolderPath path={repoPath} />
        </div>
        <Segments
          label={t("settings.keep", { project: name })}
          value={syncMode}
          disabled={updating}
          onChange={(next) => update.mutate({ syncMode: next })}
          options={[
            { value: "local_only", label: t("sync.local") },
            { value: "synced", label: t("sync.synced") },
          ]}
        />
      </div>
      <SyncState project={project} update={update} />
    </div>
  );
}
