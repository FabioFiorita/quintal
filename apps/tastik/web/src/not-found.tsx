import { Link } from "@tanstack/react-router";
import { useLanguage } from "./language.tsx";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Empty, EmptyContent, EmptyDescription } from "@quintal/ui/shadcn/empty";
import { AppPage } from "./app-page.tsx";

export function NotFound() {
  const { t } = useLanguage();
  return (
    <AppPage title={t("app.notFound")}>
      <Empty role="status" className="border">
        <EmptyDescription>{t("app.notFoundDetail")}</EmptyDescription>
        <EmptyContent>
          <Link to="/" className={buttonVariants({ size: "lg" })}>
            {t("app.backToLists")}
          </Link>
        </EmptyContent>
      </Empty>
    </AppPage>
  );
}
