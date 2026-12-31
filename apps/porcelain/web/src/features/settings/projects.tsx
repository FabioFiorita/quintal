import {
  projectWords,
  useProjectFolders,
  useProjects,
  useWhenToAsk,
  type ProjectFolderChoice,
} from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { Switch } from "@quintal/ui/shadcn/switch";
import { SettingsBlock, SettingsRow, SettingsSection, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useParams } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";

export function Projects() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(useParams({ strict: false }).projectId);
  return (
    <SettingsSection title={t("sidebar.projects")} note={t("settings.projects.body")}>
      <Loaded query={useProjects()}>
        {(projects) =>
          projects.length === 0 ? (
            <SettingsBlock>
              <p className="text-sm text-muted-foreground">{t("settings.projects.empty")}</p>
            </SettingsBlock>
          ) : (
            projects.map((project) => (
              <OneProject
                key={project.id}
                project={project}
                isOpen={project.id === open}
                onOpen={(next) => setOpen(next ? project.id : undefined)}
              />
            ))
          )
        }
      </Loaded>
    </SettingsSection>
  );
}

function OneProject({
  project,
  isOpen,
  onOpen,
}: {
  project: Project;
  isOpen: boolean;
  onOpen: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const { id, name } = project;
  const action = t(isOpen ? "settings.project.done" : "settings.project.change");
  return (
    <section aria-label={name}>
      <SettingsRow
        icon={<span className="font-medium">{name.slice(0, 1).toUpperCase()}</span>}
        title={name}
        description={<span className="wrap-anywhere">{projectWords(t, project)}</span>}
        action={
          <Button
            compact
            aria-expanded={isOpen}
            aria-label={`${action}: ${name}`}
            onClick={() => onOpen(!isOpen)}
          >
            {action}
          </Button>
        }
      />
      {isOpen ? (
        <div className="divide-y border-t bg-muted/40">
          <Folders projectId={id} />
          <WhenToAsk projectId={id} />
        </div>
      ) : null}
    </section>
  );
}

function Folders({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const folders = useProjectFolders(t, projectId);
  if (!folders) return null;
  const { label, body, isOwn, turn, savedKey } = folders;
  return (
    <Setting
      title={label}
      body={body}
      action={<Switch aria-label={label} checked={isOwn} onCheckedChange={(on) => turn(on)} />}
    >
      {isOwn ? <FoldersForm key={savedKey} folders={folders} /> : null}
    </Setting>
  );
}

function FoldersForm({ folders }: { folders: ProjectFolderChoice }) {
  const { t } = useLanguage();
  const form = useForm({
    defaultValues: folders.saved,
    onSubmit: ({ value }) => folders.save(value),
  });
  return (
    <form
      aria-label={folders.label}
      className="grid w-full gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {folders.fields.map(({ agent, ...words }) => (
        <form.Field key={agent} name={agent}>
          {(field) => (
            <TextField
              type="code"
              autoComplete="off"
              value={field.state.value}
              onChange={field.handleChange}
              {...words}
            />
          )}
        </form.Field>
      ))}
      <Problem error={folders.error} />
      <form.Subscribe selector={({ values }) => folders.canSave(values)}>
        {(canSave) => (
          <Button
            type="submit"
            variant="default"
            disabled={!canSave}
            loading={folders.isSaving}
            className="justify-self-start"
          >
            {t("project.folders.save")}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}

function WhenToAsk({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const when = useWhenToAsk(t, projectId);
  if (!when) return null;
  return (
    <Setting title={when.choice.label} body={when.body}>
      <Segments {...when.choice} className="max-w-full" />
      <Problem error={when.error} />
    </Setting>
  );
}

function Setting({
  title,
  body,
  action,
  children,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SettingsBlock>
      <div className="flex w-full items-start justify-between gap-4">
        <div className="grid gap-0.5">
          <h3 className="font-medium">{title}</h3>
          <p className="text-sm text-pretty text-muted-foreground">{body}</p>
        </div>
        {action}
      </div>
      {children}
    </SettingsBlock>
  );
}

const Problem = ({ error }: { error: unknown }) =>
  error ? (
    <Notice className="w-full">
      <Failure error={error} />
    </Notice>
  ) : null;
