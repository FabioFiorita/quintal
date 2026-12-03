import { useLanguage } from "../../language.tsx";
import { Notice } from "../../ui/notice.tsx";
import { Page } from "../../ui/page.tsx";

export function ListsScreen() {
  const { t } = useLanguage();
  return (
    <Page title={t("lists.title")}>
      <Notice tone="status">
        <p>{t("lists.empty")}</p>
      </Notice>
    </Page>
  );
}
