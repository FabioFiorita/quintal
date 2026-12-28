import { useMachine, useSyncTopic, useUpdateProject } from "@porcelain/client";
import type { Project, SyncMode } from "@porcelain/contracts";
import { useState } from "react";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChoiceCards } from "@/ui/choice-cards.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { CheckIcon, CloudIcon, LockIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

export function ProjectSync({
  project,
  topicId,
  quiet,
}: {
  project: Project;
  topicId?: string;
  quiet?: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const local = project.syncMode === "local_only";
  const name = t(local ? "sync.local" : "sync.synced");
  const Icon = local ? LockIcon : CloudIcon;
  return (
    <>
      <Button
        compact
        variant="ghost"
        aria-label={`${project.name}: ${name}`}
        onClick={() => setOpen(true)}
        className={
          quiet
            ? "h-6 gap-1 px-1.5 text-xs font-normal text-muted-foreground hover:bg-hover"
            : "text-muted-foreground hover:bg-hover"
        }
      >
        <Icon aria-hidden="true" className={quiet ? "size-3" : "size-3.5"} />
        <span className={quiet ? "" : "hidden wide:inline"}>{name}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("app.close")}>
          <SyncChoice project={project} topicId={topicId} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function SyncChoice({ project, topicId }: { project: Project; topicId: string | undefined }) {
  const { t } = useLanguage();
  const update = useUpdateProject(project.id);
  const { data: machine } = useMachine();
  const machineName = machine?.name ?? "Porcelain";
  const synced = project.syncMode === "synced";
  return (
    <>
      <DialogHeader>
        <DialogTitle>{project.name}</DialogTitle>
        <DialogDescription className="font-mono text-xs wrap-anywhere">
          {project.repoPath}
        </DialogDescription>
      </DialogHeader>
      <ChoiceCards<SyncMode>
        label={t("sync.choose")}
        value={
          update.isPending ? (update.variables.syncMode ?? project.syncMode) : project.syncMode
        }
        disabled={update.isPending}
        onChange={(syncMode) => update.mutate({ syncMode })}
        choices={[
          {
            value: "local_only",
            icon: <LockIcon aria-hidden="true" />,
            title: t("sync.local"),
            body: t("sync.local.body", { machine: machineName }),
          },
          {
            value: "synced",
            icon: <CloudIcon aria-hidden="true" />,
            title: t("sync.synced"),
            body: t("sync.synced.body"),
          },
        ]}
      />
      {update.isError ? (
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
      ) : null}
      {synced && machine?.cloud === false ? (
        <p className="text-muted-foreground">{t("sync.noAccount")}</p>
      ) : null}
      {synced && machine?.cloud && topicId ? <CopyNow topicId={topicId} /> : null}
    </>
  );
}

function CopyNow({ topicId }: { topicId: string }) {
  const { t } = useLanguage();
  const sync = useSyncTopic(topicId);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button loading={sync.isPending} onClick={() => sync.mutate()}>
        {sync.isSuccess ? <CheckIcon aria-hidden="true" /> : <CloudIcon aria-hidden="true" />}
        {t(sync.isSuccess ? "sync.copied" : "sync.copyNow")}
      </Button>
      {sync.isError ? (
        <Notice>
          <Failure error={sync.error} />
        </Notice>
      ) : null}
    </div>
  );
}
