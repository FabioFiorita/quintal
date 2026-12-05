import { useIsOffline } from "@tastik/client";
import type { ComponentProps } from "react";
import { ReadOnlyNote } from "./features/paywall/read-only-note.tsx";
import { SearchDialog } from "./features/search/search-dialog.tsx";
import { SignOut } from "./features/sign-in/sign-out.tsx";
import { useLanguage } from "./language.tsx";
import { AppHeader } from "./ui/app-header.tsx";
import { Page } from "./ui/page.tsx";
import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";

export function AppPage({
  children,
  hideReadOnlyNote,
  ...props
}: Omit<ComponentProps<typeof Page>, "header"> & { hideReadOnlyNote?: boolean }) {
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
      {hideReadOnlyNote ? null : <ReadOnlyNote />}
      {children}
    </Page>
  );
}
