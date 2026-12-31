import { BackButton, Button, StepHeading, StepRow } from "@quintal/ui/web";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import type { ReactNode } from "react";
import type { AccountMutation } from "../client/account-mutation.ts";
import { useVerifyEmail, type SessionCheck } from "../client/verify-email.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import type { AccountPages } from "./pages.ts";
import { FormProblem } from "@quintal/ui/web";

export interface VerifyEmailScreenProps {
  pages: Pick<AccountPages, "Page">;
  session: SessionCheck;
  resendVerification: AccountMutation<void>;
  signOut: AccountMutation<void>;
  onSignedOut: () => void;
  progress?: ReactNode;
}

export function VerifyEmailScreen({
  pages: { Page },
  session,
  resendVerification,
  signOut,
  onSignedOut,
  progress,
}: VerifyEmailScreenProps) {
  const { t, problemText } = useWebAccountLanguage();
  const { email, notice, checking, resending, check, resend } = useVerifyEmail(
    problemText,
    session,
    resendVerification,
  );
  const changeEmail = () => signOut.mutate(undefined, { onSettled: onSignedOut });

  const actions = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" type="button" disabled={resending} loading={checking} onClick={check}>
          {t("verifyEmail.check")}
        </Button>
        <Button
          size="lg"
          variant="outline"
          type="button"
          disabled={checking}
          loading={resending}
          onClick={resend}
        >
          {t("verifyEmail.resend")}
        </Button>
      </div>
      {notice?.kind === "notYet" || notice?.kind === "resent" ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t(notice.kind === "notYet" ? "verifyEmail.notYet" : "verifyEmail.resent")}
        </p>
      ) : (
        <FormProblem message={notice?.message} />
      )}
    </>
  );

  if (progress !== undefined) {
    return (
      <>
        <StepRow
          back={
            <BackButton
              label={t("verifyEmail.useOther")}
              onClick={changeEmail}
              disabled={checking || resending}
              loading={signOut.isPending}
            />
          }
        >
          {progress}
        </StepRow>
        <div className="flex flex-1 flex-col gap-8">
          <StepHeading title={t("verifyEmail.title")} lead={t("verifyEmail.lead", { email })} />
          <div className="grid content-start gap-4">{actions}</div>
        </div>
      </>
    );
  }

  return (
    <Page title={t("verifyEmail.title")}>
      <Card>
        <CardContent className="grid gap-4">
          <p className="text-muted-foreground">{t("verifyEmail.lead", { email })}</p>
          {actions}
        </CardContent>
      </Card>
      <Button
        variant="outline"
        size="lg"
        type="button"
        className="w-fit"
        loading={signOut.isPending}
        onClick={changeEmail}
      >
        {t("verifyEmail.useOther")}
      </Button>
    </Page>
  );
}
