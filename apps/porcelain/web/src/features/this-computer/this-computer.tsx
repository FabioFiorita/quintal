import {
  localDaemonModes,
  type ThisComputerBridge,
  type LinkStart,
  type LocalDaemon,
  type LocalDaemonMode,
} from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { SettingsBlock, SettingsRow, SettingsSection } from "@quintal/ui/web";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChoiceCards } from "@/ui/choice-cards.tsx";
import { AppWindowIcon, EyeIcon, PowerIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { StatusDot, type Tone } from "@/ui/status-dot.tsx";
import { useLinkThisComputer, useLocalDaemon, useRunLocalDaemon } from "./queries.ts";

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

export function ThisComputer({ computer }: { computer: ThisComputerBridge }) {
  const { t } = useLanguage();
  const { data: daemon } = useLocalDaemon(computer);
  const change = useRunLocalDaemon(computer);
  const asked = change.isPending ? change.variables : undefined;
  if (!daemon) return null;
  const state = stateOf(daemon, asked);
  const mode = asked ?? daemon.mode;
  return (
    <SettingsSection title={t("local.title")} note={t("local.body")}>
      <SettingsBlock>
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
            className="w-full"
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
      </SettingsBlock>
      <SettingsRow
        title={t("local.status")}
        description={
          <>
            <span role="status" className="flex items-center gap-2">
              <StatusDot tone={tones[state]} />
              {t(words[state])}
            </span>
            {state === "running" && daemon.linkedTo ? (
              <span className="wrap-anywhere">{daemon.linkedTo}</span>
            ) : null}
          </>
        }
      />
      {state === "running" && !daemon.linkedTo ? <LinkThis computer={computer} /> : null}
    </SettingsSection>
  );
}

function LinkThis({ computer }: { computer: ThisComputerBridge }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const link = useLinkThisComputer(computer);
  const problem = link.data && "problem" in link.data ? link.data.problem : undefined;
  const approve = (started: LinkStart) => {
    if ("code" in started) void navigate({ to: "/link/$code", params: { code: started.code } });
  };
  return (
    <SettingsBlock>
      {problem ? <Notice className="w-full">{t(`local.link.${problem}`)}</Notice> : null}
      <Button
        variant="default"
        loading={link.isPending}
        onClick={() => link.mutate(undefined, { onSuccess: approve })}
      >
        {t("account.approve")}
      </Button>
    </SettingsBlock>
  );
}

function stateOf({ state }: LocalDaemon, asked: LocalDaemonMode | undefined): State {
  if (asked) return asked === "off" ? "stopping" : "starting";
  return state === "failed" ? "stopped" : state;
}
