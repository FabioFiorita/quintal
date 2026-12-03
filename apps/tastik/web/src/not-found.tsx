import { useLanguage } from "./language.tsx";
import { LinkButton } from "./ui/link-button.tsx";
import { Notice } from "./ui/notice.tsx";
import { AppPage } from "./app-page.tsx";

export function NotFound() {
  const { t } = useLanguage();
  return (
    <AppPage title={t("app.notFound")}>
      <Notice tone="status">
        <p>{t("app.notFoundDetail")}</p>
        <LinkButton to="/">{t("app.backToLists")}</LinkButton>
      </Notice>
    </AppPage>
  );
}
