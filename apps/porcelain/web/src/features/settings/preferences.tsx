import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import { SettingsBlock, SettingsSection } from "@quintal/ui/web";
import { useLanguage, useLanguageChoice } from "@/language.tsx";
import { Segments } from "@/ui/segments.tsx";
import { ThemeCards } from "./theme-cards.tsx";

export function Preferences() {
  const { t } = useLanguage();
  const { language, chooseLanguage } = useLanguageChoice();
  const names = { system: t("theme.system"), ...ownLanguageNames };
  return (
    <>
      <SettingsSection title={t("theme.choose")} note={t("settings.look.body")}>
        <SettingsBlock>
          <ThemeCards />
        </SettingsBlock>
      </SettingsSection>
      <SettingsSection title={t("settings.language")}>
        <SettingsBlock>
          <Segments
            label={t("settings.language")}
            value={language}
            onChange={chooseLanguage}
            options={languageChoices.map((value) => ({ value, label: names[value] }))}
            className="max-w-full"
          />
        </SettingsBlock>
      </SettingsSection>
    </>
  );
}
