import { agentSteps } from "@porcelain/client";
import { themes } from "@porcelain/contracts";
import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import { changeLook, useLook } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Choice, FormScreen, InfoRow, Rows } from "../../ui/index.ts";
import { Account } from "./account.tsx";
import { Computers } from "./computers.tsx";
import { OldReviews } from "./old-reviews.tsx";
import { Titled } from "./titled.tsx";

export function SettingsScreen() {
  return (
    <FormScreen>
      <OldReviews />
      <Look />
      <Computers />
      <AgentSteps />
      <Account />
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
      <Titled title={t("theme.choose")}>
        <Choice
          fill
          label={t("theme.choose")}
          value={look?.theme ?? "system"}
          onChange={(theme) => void changeLook({ theme })}
          options={themes.map((value) => ({ value, label: themeNames[value] }))}
        />
      </Titled>
      <Titled title={t("settings.language")} note={t("settings.look.body")}>
        <Choice
          label={t("settings.language")}
          value={look?.language ?? "system"}
          onChange={(language) => void changeLook({ language })}
          options={languageChoices.map((value) => ({ value, label: names[value] }))}
        />
      </Titled>
    </>
  );
}
