import {
  localDaemonModes,
  type DesktopBridge,
  type LocalDaemon,
  type LocalDaemonMode,
} from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import type { ReactNode } from "react";
import { Line, Panel, Section } from "@/features/settings/section.tsx";
import { useIntroduced } from "@/features/welcome/introduced.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChoiceCards } from "@/ui/choice-cards.tsx";
import { AppWindowIcon, EyeIcon, PowerIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { StatusDot, type Tone } from "@/ui/status-dot.tsx";
import { useDesktopConnection, useLocalDaemon, useRunLocalDaemon } from "./queries.ts";

const icons: Record<LocalDaemonMode, ReactNode> = {
  off: <EyeIcon aria-hidden="true" />,
  open: <AppWindowIcon aria-hidden="true" />,
  always: <PowerIcon aria-hidden="true" />,
};

type State = "running" | "starting" | "stopping" | "stopped";
const words = {
  running: "local.running",
  starting: "local.starting",
  stopping: "local.stopping",
  stopped: "local.stopped",
} as const satisfies Record<State, TranslationKey>;
const tones: Record<State, Tone> = {
  running: "good",
  starting: "waiting",
  stopping: "waiting",
  stopped: "quiet",
};

export function ThisComputer({ desktop }: { desktop: DesktopBridge }) {
  const { t } = useLanguage();
  const { data: daemon } = useLocalDaemon(desktop);
  const change = useRunLocalDaemon(desktop);
  const asked = change.isPending ? change.variables : undefined;
  if (!daemon) return null;
  const state = stateOf(daemon, asked);
  const mode = asked ?? daemon.mode;
  return (
    <Section title="local.title" body="local.body">
      <ChoiceCards
        label={t("local.mode")}
        value={mode}
        disabled={change.isPending || daemon.state === "starting"}
        onChange={(next) => change.mutate(next)}
        choices={localDaemonModes.map((value) => ({
          value,
          icon: icons[value],
          title: t(`local.${value}`),
          body: t(`local.${value}.body`),
        }))}
      />
      {daemon.problem && !asked ? (
        <Notice
          action={
            <Button compact onClick={() => change.mutate(mode)}>
              {t("app.retry")}
            </Button>
          }
        >
          {t(`local.problem.${daemon.problem}`)}
          {daemon.detail ? (
            <code className="mt-1 block font-mono text-xs wrap-anywhere">{daemon.detail}</code>
          ) : null}
        </Notice>
      ) : null}
      <Panel>
        <Line label={t("local.status")}>
          <span role="status" className="flex items-center gap-2">
            <StatusDot tone={tones[state]} />
            {t(words[state])}
          </span>
        </Line>
        {state === "running" && daemon.address ? (
          <Line label={t("settings.address")}>
            <code className="font-mono text-xs wrap-anywhere">{daemon.address}</code>
          </Line>
        ) : null}
      </Panel>
      <Switches desktop={desktop} running={state === "running"} />
    </Section>
  );
}

function stateOf({ state }: LocalDaemon, asked: LocalDaemonMode | undefined): State {
  if (asked) return asked === "off" ? "stopping" : "starting";
  return state === "failed" ? "stopped" : state;
}

function Switches({ desktop, running }: { desktop: DesktopBridge; running: boolean }) {
  const { t } = useLanguage();
  const [, setIntroduced] = useIntroduced();
  const connection = useDesktopConnection(desktop);
  const leaveFor = async (changing: Promise<void>) => {
    await changing;
    window.location.assign("/");
  };
  if (connection?.using === "local") {
    const { remote } = connection;
    return (
      <Button
        className="self-start"
        onClick={() => void leaveFor(remote ? desktop.use("remote") : desktop.disconnect())}
      >
        {remote ? t("local.back", { machine: new URL(remote).host }) : t("local.other")}
      </Button>
    );
  }
  if (!running) return null;
  return (
    <Button
      variant="default"
      className="self-start"
      onClick={() => {
        setIntroduced("yes");
        void leaveFor(desktop.use("local"));
      }}
    >
      {t("local.use")}
    </Button>
  );
}
