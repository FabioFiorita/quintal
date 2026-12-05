import {
  useDeleteAccount,
  useResendVerification,
  useSession,
  useSignOutEverywhere,
  useSubscriptionManagement,
} from "@tastik/client";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { Button, buttonVariants } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { accountFailure } from "../sign-in/failure.ts";
import { DisplayName } from "./display-name.tsx";
import { TwoStepSignIn } from "./two-step.tsx";

export function AccountScreen() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const session = useSession();
  const deletion = useDeleteAccount();
  const signOutEverywhere = useSignOutEverywhere();
  const resending = useResendVerification();
  const [failed, setFailed] = useState(false);
  const management = useSubscriptionManagement().data;
  const manageUrl = management?.url ?? null;
  const renewal = management?.renews
    ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
    : null;
  const manage = (variant: "ghost" | "outline") =>
    manageUrl ? (
      <a href={manageUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant })}>
        {t("subscription.manage")}
      </a>
    ) : null;
  const email = session.data?.account.email ?? "";
  const verified = session.data?.account.emailVerified ?? false;

  async function leave(action: () => Promise<unknown>) {
    setFailed(false);
    try {
      await action();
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
          <div className="max-w-full">
            <p className="text-muted-foreground">{t("account.signedInAs")}</p>
            <p className="break-words">{email}</p>
          </div>
          <p className="text-muted-foreground">
            {verified ? t("account.verified") : t("account.unverified")}
          </p>
          {verified ? null : (
            <Button
              variant="outline"
              type="button"
              disabled={resending.isPending || resending.isSuccess}
              onClick={() => resending.mutate()}
            >
              {t("account.resend")}
            </Button>
          )}
          {resending.isSuccess ? (
            <p role="status" className="text-muted-foreground">
              {t("account.resent")}
            </p>
          ) : null}
          {resending.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {t(accountFailure(resending.error))}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <DisplayName />
      <TwoStepSignIn />
      <ConnectedAssistants />
      <div className="-ml-3 flex flex-wrap gap-1">
        {manage("ghost")}
        <Confirm
          trigger={t("signOutEverywhere.action")}
          title={t("signOutEverywhere.confirm")}
          description={t("signOutEverywhere.detail", { email })}
          confirm={t("signOutEverywhere.action")}
          cancel={t("list.cancel")}
          onConfirm={() => leave(() => signOutEverywhere.mutateAsync())}
        />
        <Confirm
          trigger={t("deleteAccount.action")}
          title={t("deleteAccount.confirm")}
          description={t("deleteAccount.detail", { email })}
          aside={
            renewal ? (
              <div className="grid justify-items-start gap-2">
                <p className="font-medium">{renewal}</p>
                {management?.store === "web" ? null : manage("outline")}
              </div>
            ) : undefined
          }
          confirm={t("deleteAccount.action")}
          cancel={t("list.cancel")}
          onConfirm={() => leave(() => deletion.mutateAsync())}
        />
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {t("signIn.failure")}
        </p>
      ) : null}
    </AppPage>
  );
}
