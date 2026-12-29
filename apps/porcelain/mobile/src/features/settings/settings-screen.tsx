import { useMachine } from "@porcelain/client";
import { themes, type MachineStatus } from "@porcelain/contracts";
import { View } from "react-native";
import { changeLook, languages, useConnection, useLook } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Button, Choice, FormScreen, InfoRow, Rows, Text } from "../../ui/index.ts";
import { useLive } from "../live.ts";
import { ForgetLink } from "./disconnect.tsx";

export function SettingsScreen() {
  return (
    <FormScreen>
      <Look />
      <Machine />
    </FormScreen>
  );
}

function Look() {
  const { t } = useLanguage();
  const look = useLook();
  const names = { system: t("phone.system"), en: "English", "pt-BR": "Português (Brasil)" };
  const themeNames = {
    system: t("phone.system"),
    light: t("theme.light"),
    dark: t("theme.dark"),
  };
  return (
    <View className="gap-5">
      <View className="gap-2">
        <Text variant="label">{t("theme.choose")}</Text>
        <Choice
          fill
          label={t("theme.choose")}
          value={look?.theme ?? "system"}
          onChange={(theme) => void changeLook({ theme })}
          options={themes.map((value) => ({ value, label: themeNames[value] }))}
        />
      </View>
      <View className="gap-2">
        <Text variant="label">{t("settings.language")}</Text>
        <Choice
          label={t("settings.language")}
          value={look?.language ?? "system"}
          onChange={(language) => void changeLook({ language })}
          options={languages.map((value) => ({ value, label: names[value] }))}
        />
      </View>
      <Text variant="quiet">{t("settings.look.body")}</Text>
    </View>
  );
}

function Machine() {
  const { t } = useLanguage();
  const connection = useConnection();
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
        <InfoRow label={t("settings.address")} detail={connection?.address} />
        {machine ? (
          <>
            <InfoRow label="Claude Code" value={tool(machine.tools.claude)} />
            <InfoRow label="Codex" value={tool(machine.tools.codex)} />
          </>
        ) : null}
      </Rows>
      <Text variant="quiet">{t("settings.machine.body")}</Text>
      <Button
        kind="secondary"
        label={t("settings.checkAgain")}
        loading={isFetching}
        onPress={() => void refetch()}
      />
      <ForgetLink />
    </>
  );
}
