import { themes } from "@porcelain/contracts";
import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import { changeLook, useLook } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Choice, FormScreen } from "../../ui/index.ts";
import { Titled } from "./titled.tsx";

export function LookScreen() {
  const { t } = useLanguage();
  const look = useLook();
  const names = { system: t("phone.system"), ...ownLanguageNames };
  const themeNames = {
    system: t("phone.system"),
    light: t("theme.light"),
    dark: t("theme.dark"),
  };
  return (
    <FormScreen>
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
    </FormScreen>
  );
}
