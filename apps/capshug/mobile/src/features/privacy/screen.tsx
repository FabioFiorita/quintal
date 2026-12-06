import { privacyPolicy } from "@capshug/i18n/legal";
import { LegalDocumentScreen } from "./legal-document.tsx";

export function PrivacyScreen() {
  return <LegalDocumentScreen document={privacyPolicy} />;
}
