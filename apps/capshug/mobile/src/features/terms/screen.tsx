import { termsOfUse } from "@capshug/i18n/legal";
import { useRouter } from "expo-router";
import { TextLink, useLanguage } from "../../ui/index.ts";
import { LegalDocumentScreen } from "../privacy/legal-document.tsx";

export function TermsScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <LegalDocumentScreen
      document={termsOfUse}
      after={{
        "terms.data.title": (
          <TextLink
            inline
            label={t("privacy.title")}
            onPress={() => router.navigate("/account/privacy")}
          />
        ),
      }}
    />
  );
}
