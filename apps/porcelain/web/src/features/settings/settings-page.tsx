import { useLiveUpdates, useMachine, useProjects } from "@porcelain/client";
import type { MachineStatus } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { daemonAddress } from "@/connection.ts";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { AddProject } from "@/features/projects/add-project.tsx";
import { ProjectSetting } from "@/features/projects/project-setting.tsx";
import { SampleLink } from "@/features/sample/sample-link.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { languageChoices, useLanguage, useLanguageChoice } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CloudIcon, LockIcon, PlusIcon } from "@/ui/icons.ts";
import { Segments } from "@/ui/segments.tsx";
import { DisconnectButton } from "./disconnect-button.tsx";
import { ThemeCards } from "./theme-cards.tsx";

export function SettingsPage() {
  const { t } = useLanguage();
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2 px-3 desk:pl-1">
        <SidebarButton />
        <h1 className="text-base font-semibold wide:text-xl">{t("view.settings")}</h1>
      </header>
      <main className="min-h-0 flex-1 wide:pr-2 wide:pb-2">
        <div className="h-full overflow-y-auto overscroll-contain border-t bg-paper wide:rounded-xl wide:border">
          <div className="mx-auto max-w-215 divide-y px-4 wide:px-8">
            <Projects />
            <Look />
            <Machine />
            <Account />
          </div>
        </div>
      </main>
    </div>
  );
}

function Section({
  title,
  body,
  children,
}: {
  title: TranslationKey;
  body: TranslationKey;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <section
      aria-label={t(title)}
      className="grid gap-x-10 gap-y-4 py-8 wide:grid-cols-[14rem_minmax(0,1fr)]"
    >
      <div>
        <h2 className="text-base font-semibold">{t(title)}</h2>
        <p className="mt-1 text-pretty text-muted-foreground">{t(body)}</p>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

const Panel = ({ children }: { children: ReactNode }) => (
  <div className="divide-y rounded-xl border bg-raised">{children}</div>
);

function Line({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="font-medium">{label}</span>
      <span className="flex items-center gap-2 text-muted-foreground">{children}</span>
    </div>
  );
}

function Projects() {
  const { t } = useLanguage();
  const { data: machine } = useMachine();
  const [adding, setAdding] = useState(false);
  return (
    <Section title="settings.projects" body="settings.projects.body">
      <Loaded query={useProjects()}>
        {(projects) =>
          projects.length === 0 ? null : (
            <ul
              aria-label={t("settings.projects")}
              className="divide-y rounded-xl border bg-raised"
            >
              {projects.map((project) => (
                <li key={project.id}>
                  <ProjectSetting project={project} />
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
      <dl className="flex flex-col gap-3 rounded-xl bg-sunk px-4 py-3.5">
        <div>
          <dt className="flex items-center gap-1.5 font-semibold">
            <LockIcon aria-hidden="true" className="size-3.5" />
            {t("sync.local")}
          </dt>
          <dd className="mt-0.5 text-muted-foreground">
            {t("sync.local.body", { machine: machine?.name ?? "Porcelain" })}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 font-semibold">
            <CloudIcon aria-hidden="true" className="size-3.5" />
            {t("sync.synced")}
          </dt>
          <dd className="mt-0.5 text-muted-foreground">{t("sync.synced.body")}</dd>
        </div>
      </dl>
      <Button onClick={() => setAdding(true)} className="self-start">
        <PlusIcon aria-hidden="true" />
        {t("project.add")}
      </Button>
      <AddProject open={adding} onClose={() => setAdding(false)} />
    </Section>
  );
}

function Look() {
  const { t } = useLanguage();
  const { language, chooseLanguage } = useLanguageChoice();
  const names = {
    system: t("theme.system"),
    en: "English",
    "pt-BR": "Português (Brasil)",
  } satisfies Record<(typeof languageChoices)[number], string>;
  return (
    <Section title="settings.look" body="settings.look.body">
      <ThemeCards />
      <h3 className="mt-3 font-sans text-sm font-semibold">{t("settings.language")}</h3>
      <Segments
        label={t("settings.language")}
        value={language}
        onChange={chooseLanguage}
        options={languageChoices.map((value) => ({ value, label: names[value] }))}
        className="max-w-full self-start"
      />
    </Section>
  );
}

function Machine() {
  const { t } = useLanguage();
  const { data: machine, isFetching, refetch } = useMachine();
  const lost = useLiveUpdates(useQueryClient()) === "lost";
  if (!machine) return null;
  return (
    <Section title="settings.machine" body="settings.machine.body">
      <Panel>
        <Line label={machine.name}>
          <span role="status" className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${lost ? "bg-amber" : "bg-celadon"}`}
            />
            {t(lost ? "connection.lost" : "machine.reads")}
          </span>
        </Line>
        <Line label={t("settings.address")}>
          <code className="font-mono text-xs wrap-anywhere">{daemonAddress}</code>
        </Line>
        <Line label="Claude Code">
          <Tool tool={machine.tools.claude} />
        </Line>
        <Line label="Codex">
          <Tool tool={machine.tools.codex} />
        </Line>
      </Panel>
      <div className="flex flex-wrap gap-2">
        <Button loading={isFetching} onClick={() => void refetch()}>
          {t("settings.checkAgain")}
        </Button>
        <DisconnectButton />
      </div>
    </Section>
  );
}

function Tool({ tool: { version, signedIn } }: { tool: MachineStatus["tools"]["claude"] }) {
  const { t } = useLanguage();
  if (version === null) return t("settings.tool.missing");
  return t(signedIn ? "settings.tool.ready" : "settings.tool.signedOut");
}

function Account() {
  const { t } = useLanguage();
  const { data: machine } = useMachine();
  const { data: projects } = useProjects();
  const { format } = useCounts();
  const synced = projects?.filter(({ syncMode }) => syncMode === "synced").length ?? 0;
  if (!machine) return null;
  return (
    <Section title="settings.account" body="settings.account.body">
      <Panel>
        <Line label={t("settings.account.status")}>
          {t(machine.cloud ? "settings.account.ready" : "settings.account.none")}
        </Line>
        <Line label={t("settings.account.synced")}>{format(synced)}</Line>
      </Panel>
      {machine.cloud ? null : (
        <p className="text-muted-foreground">{t("settings.account.later")}</p>
      )}
      <p>
        <SampleLink className="font-medium underline underline-offset-4" />
      </p>
    </Section>
  );
}
