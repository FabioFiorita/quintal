import { projectWords, useProjects, useProjectSetup } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { SettingsBlock, SettingsRow, SettingsSection } from "@quintal/ui/web";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { Loaded } from "@/features/loaded.tsx";
import { SetupForm } from "@/features/project-setup.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";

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
        <div className="border-t bg-muted/40">
          <Setup projectId={id} />
        </div>
      ) : null}
    </section>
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
