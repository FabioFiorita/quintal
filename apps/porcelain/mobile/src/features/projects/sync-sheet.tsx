import { useIsUpdating, useMachine, useUpdateProject } from "@porcelain/client";
import type { Project, SyncMode } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { ChoiceCards, Note, Sheet, View, Words } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

export function SyncSheet({
  project,
  open,
  onClose,
}: {
  project: Project;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const update = useUpdateProject(project.id);
  const { data: machine } = useMachine();
  const updating = useIsUpdating(project.id);
  const kept = project.syncMode;
  return (
    <Sheet open={open} title={project.name} titleVariant="name" onClose={onClose}>
      <View gap="regular">
        <ChoiceCards<SyncMode>
          label={t("sync.choose")}
          picked={[kept]}
          disabled={updating}
          onChange={([syncMode]) => {
            if (syncMode && syncMode !== kept) update.mutate({ syncMode });
          }}
          options={[
            {
              value: "local_only",
              label: t("sync.local"),
              detail: t("sync.local.body", { machine: machine?.name ?? "Porcelain" }),
            },
            { value: "synced", label: t("sync.synced"), detail: t("sync.synced.body") },
          ]}
        />
        {updating && project.cloudCopy ? (
          <Words size="small" tone="quiet" live>
            {t("sync.removing")}
          </Words>
        ) : null}
        {update.isError ? (
          <Note>
            <Failure error={update.error} />
            {kept === "synced" ? <Words size="small">{t("sync.stillSynced")}</Words> : null}
          </Note>
        ) : null}
        {kept === "synced" && machine?.cloud === false ? (
          <Words size="small" tone="quiet">
            {t("sync.noAccount")}
          </Words>
        ) : null}
      </View>
    </Sheet>
  );
}
