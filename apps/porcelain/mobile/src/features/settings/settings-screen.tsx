import { agentSteps, useMachine } from "@porcelain/client";
import { themes, type MachineStatus } from "@porcelain/contracts";
import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import type { ReactNode } from "react";
import { View } from "react-native";
import { changeLook, useConnection, useLook } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Button, FormScreen, InfoRow, PickOne, Rows, Segments, Text } from "../../ui/index.ts";
import { SignedIn } from "../account/signed-in.tsx";
import { useLive } from "../live.ts";
import { ForgetLink } from "./disconnect.tsx";

export function SettingsScreen() {
  return (
    <FormScreen>
      <AgentSteps />
      <Look />
      <Machine />
    </FormScreen>
  );
}

function AgentSteps() {
  const { t } = useLanguage();
  return (
    <Rows title={t("settings.agent")}>
      {agentSteps.map((step) => (
        <InfoRow
          key={step}
          label={t(`settings.agent.${step}`)}
          detail={t(`settings.agent.${step}.body`)}
        />
      ))}
    </Rows>
  );
}

function Look() {
  const { t } = useLanguage();
  const look = useLook();
  const names = { system: t("phone.system"), ...ownLanguageNames };
  const themeNames = {
    system: t("phone.system"),
    light: t("theme.light"),
    dark: t("theme.dark"),
  };
  return (
    <>
      <View className="gap-1.5">
        <Text variant="label">{t("theme.choose")}</Text>
        <Segments
          label={t("theme.choose")}
          value={look?.theme ?? "system"}
          onChange={(theme) => void changeLook({ theme })}
          options={themes.map((value) => ({ value, label: themeNames[value] }))}
        />
      </View>
      <View className="gap-2">
        <PickOne
          label={t("settings.language")}
          value={look?.language ?? "system"}
          onChange={(language) => void changeLook({ language })}
          options={languageChoices.map((value) => ({ value, label: names[value] }))}
        />
        <Note text={t("settings.look.body")} />
      </View>
    </>
  );
}

function Titled({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <View className="px-3">
        <Text variant="section">{title}</Text>
      </View>
      {children}
      {note ? <Note text={note} /> : null}
    </View>
  );
}

function Note({ text }: { text: string }) {
  return (
    <View className="px-3">
      <Text variant="quiet">{text}</Text>
    </View>
  );
}

function Machine() {
  const { t } = useLanguage();
  const connection = useConnection();
  const typed = connection && "token" in connection ? connection : undefined;
  const { data: machine, isFetching, refetch } = useMachine();
  const lost = useLive() === "lost";
  const tool = ({ version, signedIn }: MachineStatus["tools"]["claude"]) => {
    if (version === null) return t("settings.tool.missing");
    return t(signedIn ? "settings.tool.ready" : "settings.tool.signedOut");
  };
  return (
    <>
      <Rows title={t("settings.machine")}>
        <InfoRow
          label={machine?.name ?? "Porcelain"}
          value={t(lost ? "connection.lost" : "machine.reads")}
        />
        {typed ? <InfoRow label={t("settings.address")} detail={typed.address} /> : null}
        {machine ? (
          <>
            <InfoRow label="Claude Code" value={tool(machine.tools.claude)} />
            <InfoRow label="Codex" value={tool(machine.tools.codex)} />
          </>
        ) : null}
      </Rows>
      <Note text={t("settings.machine.body")} />
      <Button
        kind="secondary"
        label={t("settings.checkAgain")}
        loading={isFetching}
        onPress={() => void refetch()}
      />
      {typed ? <ForgetLink /> : <SignedIn />}
    </>
  );
}
