import { termsOfUse } from "@capshug/i18n/legal";
import { TextLink, useLanguage } from "../../ui/index.ts";
import { LegalDocumentScreen } from "../privacy/legal-document.tsx";

export function TermsScreen() {
  const { t } = useLanguage();
  return (
    <LegalDocumentScreen
      document={termsOfUse}
      after={{
        "terms.data.title": (
          <TextLink label={t("privacy.title")} href="/account/privacy" />
        ),
      }}
    />
  );
}
