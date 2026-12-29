import { agentSteps, useLiveUpdates, useMachine } from "@porcelain/client";
import type { DesktopBridge, MachineStatus } from "@porcelain/contracts";
import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { daemonAddress, door } from "@/connection.ts";
import { desktop } from "@/desktop.ts";
import { ComputersLink } from "@/features/pairing/computers-link.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { useDesktopConnection } from "@/features/this-computer/queries.ts";
import { ThisComputer } from "@/features/this-computer/this-computer.tsx";
import { useLanguage, useLanguageChoice } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { ChevronLeftIcon } from "@/ui/icons.ts";
import { Segments } from "@/ui/segments.tsx";
import { StatusDot } from "@/ui/status-dot.tsx";
import { DisconnectButton } from "./disconnect-button.tsx";
import { Line, Panel, Section } from "./section.tsx";
import { ThemeCards } from "./theme-cards.tsx";

export function SettingsPage() {
  return (
    <SettingsFrame action={<SidebarButton />}>
      {desktop ? <ThisComputer desktop={desktop} /> : null}
      <AgentSteps />
      <Look />
      <Machine />
    </SettingsFrame>
  );
}

export function AwaySettings({ desktop }: { desktop: DesktopBridge }) {
  const { t } = useLanguage();
  const cameFromAccount = useDesktopConnection(desktop)?.using === "account";
  return (
    <div className="undocked h-dvh bg-paper">
      <SettingsFrame
        action={
          cameFromAccount ? (
            <IconButton label={t("app.back")} onClick={() => window.history.back()}>
              <ChevronLeftIcon />
            </IconButton>
          ) : (
            <IconButton label={t("app.back")} render={<Link to="/" />}>
              <ChevronLeftIcon />
            </IconButton>
          )
        }
      >
        <ThisComputer desktop={desktop} />
        <LostMachine desktop={desktop} />
        {cameFromAccount ? null : <Look />}
      </SettingsFrame>
    </div>
  );
}

function SettingsFrame({ action, children }: { action: ReactNode; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2 pr-3 pl-4 undocked:pl-3 titlebar-inset:undocked:pl-21">
        {action}
        <h1 className="text-base font-semibold">{t("view.settings")}</h1>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t">
        <div className="mx-auto max-w-215 divide-y px-4 wide:px-8">{children}</div>
      </main>
    </div>
  );
}

function AgentSteps() {
  const { t } = useLanguage();
  return (
    <Section title="settings.agent" body="settings.agent.body">
      <ol className="divide-y rounded-xl border bg-raised">
        {agentSteps.map((step, index) => (
          <li key={step} className="flex gap-3 px-4 py-3">
            <span aria-hidden="true" className="w-4 text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t(`settings.agent.${step}`)}</span>
              <span className="block text-pretty text-muted-foreground">
                {t(`settings.agent.${step}.body`)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Look() {
  const { t } = useLanguage();
  const { language, chooseLanguage } = useLanguageChoice();
  const names = {
    system: t("theme.system"),
    ...ownLanguageNames,
  };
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
  const connection = useDesktopConnection(desktop);
  const lost = useLiveUpdates(useQueryClient()) === "lost";
  if (!machine) return null;
  return (
    <Section title="settings.machine" body="settings.machine.body">
      <Panel>
        <Line label={machine.name}>
          <span role="status" className="flex items-center gap-2">
            <StatusDot tone={lost ? "waiting" : "good"} />
            {t(lost ? "connection.lost" : "machine.reads")}
          </span>
        </Line>
        {door ? null : (
          <Line label={t("settings.address")}>
            <code className="font-mono text-xs wrap-anywhere">
              {connection?.address ?? daemonAddress}
            </code>
          </Line>
        )}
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
        {door ? <ComputersLink door={door} /> : null}
        {door || connection?.using === "local" ? null : <DisconnectButton />}
      </div>
    </Section>
  );
}

function LostMachine({ desktop }: { desktop: DesktopBridge }) {
  const { t } = useLanguage();
  const { isFetching, refetch } = useMachine();
  const address = useDesktopConnection(desktop)?.address;
  if (!address) return null;
  return (
    <Section title="settings.machine" body="unreachable.body">
      <Panel>
        <Line label={<code className="font-mono text-xs wrap-anywhere">{address}</code>}>
          <span role="status" className="flex items-center gap-2">
            <StatusDot tone="waiting" />
            {t("unreachable.short")}
          </span>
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
