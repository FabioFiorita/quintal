import { useDeleteAccount, useSession } from "@tastik/client";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";

export function AccountScreen() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const session = useSession();
  const deletion = useDeleteAccount();
  const [failed, setFailed] = useState(false);
  const email = session.data?.account.email ?? "";

  async function deleteAccount() {
    setFailed(false);
    try {
      await deletion.mutateAsync();
    } catch {
      setFailed(true);
      return;
    }
    await navigate({ to: "/sign-in", replace: true });
  }

  return (
    <AppPage title={t("account.title")}>
      <Card>
        <CardContent className="grid justify-items-start gap-2">
          <p className="max-w-full break-words">{t("account.signedInAs", { email })}</p>
          <div className="-ml-3">
            <Confirm
              trigger={t("deleteAccount.action")}
              title={t("deleteAccount.confirm")}
              description={t("deleteAccount.detail", { email })}
              confirm={t("deleteAccount.action")}
              cancel={t("list.cancel")}
              onConfirm={deleteAccount}
            />
          </div>
        </CardContent>
      </Card>
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {t("signIn.failure")}
        </p>
      ) : null}
    </AppPage>
  );
}
