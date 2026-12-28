import { useMachine, useUpdateProject } from "@porcelain/client";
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
  const kept = project.syncMode;
  const chosen = update.isPending ? (update.variables.syncMode ?? kept) : kept;
  return (
    <Sheet open={open} title={project.name} titleVariant="name" onClose={onClose}>
      <View gap="regular">
        <ChoiceCards<SyncMode>
          label={t("sync.choose")}
          picked={[chosen]}
          onChange={([syncMode]) => {
            if (syncMode && syncMode !== chosen && !update.isPending) update.mutate({ syncMode });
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
