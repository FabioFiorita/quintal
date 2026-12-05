import {
  useDeleteAccount,
  useResendVerification,
  useSession,
  useSignOutEverywhere,
  useSubscriptionManagement,
} from "@tastik/client";
import { siteFooterLinks, siteOrigin } from "@tastik/i18n/site";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { CreditCardIcon, LogOutIcon, MailIcon, Trash2Icon } from "../../ui/icons.ts";
import { SettingsRow, SettingsSection } from "../../ui/settings.tsx";
import { Button, buttonVariants } from "@quintal/ui/shadcn/button";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { accountFailure } from "../sign-in/failure.ts";
import type { AccountSection } from "../workspace/dialogs.ts";
import { DisplayName } from "./display-name.tsx";
import { TwoStepSignIn } from "./two-step.tsx";

export function AccountSettings({ focus }: { focus?: AccountSection }) {
  const { t, locale } = useLanguage();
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
  const manage = manageUrl ? (
    <a
      href={manageUrl}
      target="_blank"
      rel="noreferrer"
      className={buttonVariants({ variant: "outline" })}
    >
      {t("subscription.manage")} <span aria-hidden="true">↗</span>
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
    <div className="grid gap-7">
      <SettingsSection title={t("account.profile")}>
        <SettingsRow
          icon={<MailIcon />}
          title={email}
          description={
            <>
              {verified ? t("account.verified") : t("account.unverified")}
              {resending.isSuccess ? (
                <span role="status" className="block">
                  {t("account.resent")}
                </span>
              ) : null}
              {resending.isError ? (
                <span role="alert" className="block text-destructive">
                  {t(accountFailure(resending.error))}
                </span>
              ) : null}
            </>
          }
          action={
            verified ? undefined : (
              <Button
                variant="outline"
                type="button"
                disabled={resending.isPending || resending.isSuccess}
                onClick={() => resending.mutate()}
              >
                {t("account.resend")}
              </Button>
            )
          }
        />
        <DisplayName />
      </SettingsSection>
      <SettingsSection title={t("account.security")}>
        <TwoStepSignIn />
        <SettingsRow
          icon={<LogOutIcon />}
          title={t("signOutEverywhere.action")}
          description={t("account.signOutEverywhereDetail")}
          action={
            <Confirm
              trigger={t("signOutEverywhere.action")}
              triggerVariant="outline"
              title={t("signOutEverywhere.confirm")}
              description={t("signOutEverywhere.detail", { email })}
              confirm={t("signOutEverywhere.action")}
              cancel={t("list.cancel")}
              onConfirm={() => leave(() => signOutEverywhere.mutateAsync())}
            />
          }
        />
      </SettingsSection>
      <SettingsSection
        title={t("assistants.title")}
        ref={focus === "assistants" ? (element) => element?.scrollIntoView() : undefined}
      >
        <ConnectedAssistants />
      </SettingsSection>
      {manage === null ? null : (
        <SettingsSection title={t("account.subscription")}>
          <SettingsRow
            icon={<CreditCardIcon />}
            title={t("account.subscriptionDetail")}
            action={manage}
          />
        </SettingsSection>
      )}
      <SettingsSection title={t("account.legal")}>
        <nav aria-label={t("account.legal")} className="flex flex-wrap gap-x-5 gap-y-1 px-4 py-3">
          {siteFooterLinks(locale).map(({ label, path }) => (
            <a
              key={path}
              className="inline-flex min-h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              href={new URL(path, siteOrigin).href}
              target="_blank"
              rel="noreferrer"
            >
              {t(label)}
            </a>
          ))}
        </nav>
      </SettingsSection>
      <SettingsSection title={t("account.danger")} danger>
        <SettingsRow
          icon={<Trash2Icon />}
          title={t("deleteAccount.action")}
          description={t("account.deleteDetail")}
          action={
            <Confirm
              trigger={t("deleteAccount.action")}
              triggerVariant="destructive"
              title={t("deleteAccount.confirm")}
              description={t("deleteAccount.detail", { email })}
              aside={
                renewal ? (
                  <div className="grid justify-items-start gap-2">
                    <p className="font-medium">{renewal}</p>
                    {management?.store === "web" ? null : manage}
                  </div>
                ) : undefined
              }
              confirm={t("deleteAccount.action")}
              cancel={t("list.cancel")}
              onConfirm={() => leave(() => deletion.mutateAsync())}
            />
          }
        />
      </SettingsSection>
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {t("signIn.failure")}
        </p>
      ) : null}
    </div>
  );
}
