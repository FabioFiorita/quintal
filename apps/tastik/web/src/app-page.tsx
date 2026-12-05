import { useIsOffline, useSession } from "@tastik/client";
import type { ComponentProps } from "react";
import { ReadOnlyNote } from "./features/paywall/read-only-note.tsx";
import { SearchDialog } from "./features/search/search-dialog.tsx";
import { SignOut } from "./features/sign-in/sign-out.tsx";
import { useLanguage } from "./language.tsx";
import { SiteFooter } from "./site-footer.tsx";
import { AppHeader } from "./ui/app-header.tsx";
import { Page } from "./ui/page.tsx";
import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";

export function AppPage({
  children,
  hideReadOnlyNote,
  ...props
}: Omit<ComponentProps<typeof Page>, "header" | "footer" | "stage"> & {
  hideReadOnlyNote?: boolean;
}) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const signedIn = useSession().data != null;
  return (
    <Page
      header={
        <AppHeader
          homeLabel={t("app.home")}
          account={
            signedIn ? (
              <div className="flex min-w-0 items-center justify-end">
                <SearchDialog />
                <SignOut />
              </div>
            ) : null
          }
        />
      }
      footer={<SiteFooter />}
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
