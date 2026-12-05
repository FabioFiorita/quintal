import { serverAddress, supportEmail } from "../../addresses.ts";
import { DocumentSection, FormScreen, Text, useLanguage } from "../../ui/index.ts";

export function PrivacyScreen() {
  const { t } = useLanguage();
  const email = supportEmail;
  return (
    <FormScreen>
      <Text variant="quiet">{t("privacy.updated")}</Text>
      <Text>{t("privacy.intro")}</Text>
      <DocumentSection
        title={t("privacy.who.title")}
        paragraphs={[t("privacy.who.1", { email })]}
      />
      <DocumentSection
        title={t("privacy.server.title")}
        paragraphs={[
          t("privacy.server.1", { server: serverAddress }),
          t("privacy.server.2"),
          t("privacy.server.3"),
          t("privacy.server.4"),
        ]}
      />
      <DocumentSection
        title={t("privacy.reminders.title")}
        paragraphs={[t("privacy.reminders.1")]}
      />
      <DocumentSection
        title={t("privacy.ai.title")}
        paragraphs={[t("privacy.ai.1"), t("privacy.ai.2"), t("privacy.ai.3")]}
      />
      <DocumentSection
        title={t("privacy.analytics.title")}
        paragraphs={[t("privacy.analytics.1"), t("privacy.analytics.2"), t("privacy.analytics.3")]}
      />
      <DocumentSection title={t("privacy.services.title")} paragraphs={[t("privacy.services.1")]} />
      <DocumentSection
        title={t("privacy.rights.title")}
        paragraphs={[t("privacy.rights.1", { email }), t("privacy.rights.2")]}
      />
      <DocumentSection title={t("privacy.changes.title")} paragraphs={[t("privacy.changes.1")]} />
    </FormScreen>
  );
}
