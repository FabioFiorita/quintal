import { CopyField } from "@quintal/ui/web";
import { useTastikClient } from "@tastik/client";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { useLanguage } from "../../language.tsx";
import { SettingsSection } from "../../ui/settings.tsx";

export function ConnectAssistant() {
  const { t, locale } = useLanguage();
  const address = useTastikClient().mcpUrl;
  return (
    <SettingsSection title={t("assistants.connect")}>
      <div className="grid gap-3 px-4 py-3.5">
        <p className="text-sm text-muted-foreground">{t("assistants.connectDetail")}</p>
        <CopyField text={address} copy={t("assistants.copy")} copied={t("assistants.copied")} />
        <a
          href={new URL(sitePath(locale, "assistants"), siteOrigin).href}
          target="_blank"
          rel="noreferrer"
          className="w-fit text-sm underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
        >
          {t("assistants.howToConnect")} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </SettingsSection>
  );
}
