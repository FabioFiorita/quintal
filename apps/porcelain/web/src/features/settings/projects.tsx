import { projectWords, useProjects, useProjectSetup } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { SettingsBlock, SettingsRow, SettingsSection } from "@quintal/ui/web";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useAskedProject } from "@/features/account/account-window.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { SetupForm } from "@/features/project-setup.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { RemoveProjectDialog } from "./remove-project.tsx";

export function Projects() {
  const { t } = useLanguage();
  const inView = useParams({ strict: false }).projectId;
  const [open, setOpen] = useState(useAskedProject() ?? inView);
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
          <Setup projectId={id} />
          <Remove project={project} />
        </div>
      ) : null}
    </section>
  );
}

function Remove({ project }: { project: Project }) {
  const { t } = useLanguage();
  const [asking, setAsking] = useState(false);
  return (
    <SettingsBlock>
      <Button variant="destructive" onClick={() => setAsking(true)}>
        {t("project.remove")}
      </Button>
      <RemoveProjectDialog project={project} open={asking} onOpen={setAsking} />
    </SettingsBlock>
  );
}

function Setup({ projectId }: { projectId: string }) {
  const setup = useProjectSetup(useLanguage().t, projectId);
  if (!setup) return null;
  return (
    <SettingsBlock>
      <SetupForm key={setup.key} setup={setup} />
    </SettingsBlock>
  );
}
