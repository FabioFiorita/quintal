import { supportEmail } from "../../addresses.ts";
import { useRouter } from "expo-router";
import { DocumentSection, FormScreen, Text, TextLink, useLanguage } from "../../ui/index.ts";

export function TermsScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <FormScreen>
      <Text variant="quiet">{t("terms.updated")}</Text>
      <Text>{t("terms.intro")}</Text>
      <DocumentSection title={t("terms.what.title")} paragraphs={[t("terms.what.1")]} />
      <DocumentSection
        title={t("terms.medical.title")}
        paragraphs={[t("terms.medical.1"), t("terms.medical.2")]}
      />
      <DocumentSection title={t("terms.data.title")} paragraphs={[t("terms.data.1")]}>
        <TextLink
          inline
          label={t("privacy.title")}
          onPress={() => router.navigate("/account/privacy")}
        />
      </DocumentSection>
      <DocumentSection title={t("terms.account.title")} paragraphs={[t("terms.account.1")]} />
      <DocumentSection
        title={t("terms.subscription.title")}
        paragraphs={[t("terms.subscription.1")]}
      />
      <DocumentSection title={t("terms.fair.title")} paragraphs={[t("terms.fair.1")]} />
      <DocumentSection title={t("terms.warranty.title")} paragraphs={[t("terms.warranty.1")]} />
      <DocumentSection title={t("terms.law.title")} paragraphs={[t("terms.law.1")]} />
      <DocumentSection
        title={t("terms.contact.title")}
        paragraphs={[t("terms.contact.1", { email: supportEmail })]}
      />
    </FormScreen>
  );
}
