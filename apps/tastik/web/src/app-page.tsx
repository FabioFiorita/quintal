import { useIsOffline } from "@tastik/client";
import type { ComponentProps } from "react";
import { SearchDialog } from "./features/search/search-dialog.tsx";
import { SignOut } from "./features/sign-in/sign-out.tsx";
import { useLanguage } from "./language.tsx";
import { AppHeader } from "./ui/app-header.tsx";
import { Page } from "./ui/page.tsx";
import { Alert, AlertDescription } from "./ui/shadcn/alert.tsx";

export function AppPage({ children, ...props }: Omit<ComponentProps<typeof Page>, "header">) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  return (
    <Page
      header={
        <AppHeader
          homeLabel={t("app.home")}
          account={
            <div className="flex min-w-0 items-center justify-end">
              <SearchDialog />
              <SignOut />
            </div>
          }
        />
      }
      {...props}
    >
      {offline ? (
        <Alert role="status">
          <AlertDescription>{t("offline.note")}</AlertDescription>
        </Alert>
      ) : null}
      {children}
    </Page>
  );
}
