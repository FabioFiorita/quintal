import { languageChoices, ownLanguageNames } from "@porcelain/i18n";
import { Switch } from "@quintal/ui/shadcn/switch";
import { SettingsBlock, SettingsSection } from "@quintal/ui/web";
import { useId } from "react";
import { useLanguage, useLanguageChoice } from "@/language.tsx";
import { Segments } from "@/ui/segments.tsx";
import { useSharesUsage } from "@/usage.ts";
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
      <SettingsSection title={t("settings.privacy")} note={t("settings.look.body")}>
        <Usage />
      </SettingsSection>
    </>
  );
}

function Usage() {
  const { t } = useLanguage();
  const [shares, share] = useSharesUsage();
  const id = useId();
  const about = `${id}-about`;
  return (
    <SettingsBlock>
      <div className="flex w-full items-center gap-6">
        <div className="grid flex-1 gap-0.5">
          <label htmlFor={id} className="font-medium">
            {t("settings.usage")}
          </label>
          <p id={about} className="text-sm text-pretty text-muted-foreground">
            {t("settings.usage.body")}
          </p>
        </div>
        <Switch id={id} aria-describedby={about} checked={shares} onCheckedChange={share} />
      </div>
    </SettingsBlock>
  );
}
