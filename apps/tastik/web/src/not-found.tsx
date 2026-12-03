import { useLanguage } from "./language.tsx";
import { LinkButton } from "./ui/link-button.tsx";
import { Notice } from "./ui/notice.tsx";
import { Page } from "./ui/page.tsx";

export function NotFound() {
  const { t } = useLanguage();
  return (
    <Page title={t("app.notFound")}>
      <Notice tone="status">
        <p>{t("app.notFoundDetail")}</p>
        <LinkButton to="/">{t("app.backToLists")}</LinkButton>
      </Notice>
    </Page>
  );
}
