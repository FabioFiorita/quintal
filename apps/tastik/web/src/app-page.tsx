import { useIsOffline, useSession } from "@tastik/client";
import type { ComponentProps } from "react";
import { ReadOnlyNote } from "./features/paywall/read-only-note.tsx";
import { AccountMenu } from "./features/account/account-menu.tsx";
import { useLanguage } from "./language.tsx";
import { SiteFooter } from "./site-footer.tsx";
import { AppHeader } from "./ui/app-header.tsx";
import { Page } from "./ui/page.tsx";
import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";

export function AppPage({
  children,
  hideReadOnlyNote,
  hideAccount,
  ...props
}: Omit<ComponentProps<typeof Page>, "header" | "footer"> & {
  hideReadOnlyNote?: boolean;
  hideAccount?: boolean;
}) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const signedIn = useSession().data != null;
  return (
    <Page
      header={
        <AppHeader
          homeLabel={t("app.home")}
          account={signedIn && !hideAccount ? <AccountMenu /> : null}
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
