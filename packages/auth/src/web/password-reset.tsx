import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { Button, TextField } from "@quintal/ui/web";
import { useState, type FormEvent } from "react";
import { phoneAppReach } from "../client/describe-device.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { RequestPasswordReset, ResetPassword } from "../contracts/schemas.ts";
import type { AccountPages } from "./pages.ts";
import { FormProblem } from "./problem.tsx";

export interface ForgotPasswordScreenProps {
  pages: AccountPages;
  requestPasswordReset: AccountMutation<RequestPasswordReset>;
}

export function ForgotPasswordScreen({
  pages: { product, Page, Link },
  requestPasswordReset,
}: ForgotPasswordScreenProps) {
  const t = wordsFor(product);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string>();
  const [problem, setProblem] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestPasswordReset.isPending) return;
    const address = email.trim();
    setSentTo(undefined);
    setProblem(undefined);
    requestPasswordReset.mutate(
      { email: address },
      {
        onSuccess: () => setSentTo(address),
        onError: (error) => setProblem(product.failure(error).message),
      },
    );
  }

  return (
    <Page title={t("forgot.title")}>
      <Card>
        <CardContent>
          <form noValidate onSubmit={submit} aria-label={t("forgot.title")} className="grid gap-4">
            <p className="text-muted-foreground">{t("forgot.lead")}</p>
            <TextField
              label={t("signIn.email")}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(value) => {
                setEmail(value);
                setSentTo(undefined);
                setProblem(undefined);
              }}
              focusOnMount
            />
            {sentTo === undefined ? null : (
              <p role="status" className="text-muted-foreground">
                {t("forgot.sent", { email: sentTo })}
              </p>
            )}
            <FormProblem message={problem} />
            <div>
              <Button size="lg" type="submit" loading={requestPasswordReset.isPending}>
                {t("forgot.submit")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link
        to="signIn"
        className={buttonVariants({ variant: "outline", size: "lg", className: "w-fit" })}
      >
        {t("forgot.back")}
      </Link>
    </Page>
  );
}

export interface ResetPasswordScreenProps {
  pages: AccountPages;
  token: string | undefined;
  resetPassword: AccountMutation<ResetPassword>;
  appLink: string;
  userAgent: string;
}

function opensPhoneApp(userAgent: string) {
  const reach = phoneAppReach(userAgent);
  if (reach === "onTouch") return matchMedia("(pointer: coarse)").matches;
  return reach === "always";
}

export function ResetPasswordScreen({
  pages: { product, Page, Link },
  token,
  resetPassword,
  appLink,
  userAgent,
}: ResetPasswordScreenProps) {
  const t = wordsFor(product);
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resetPassword.isPending || token === undefined) return;
    setProblem(undefined);
    resetPassword.mutate(
      { token, password },
      {
        onSuccess: () => setSaved(true),
        onError: (error) => setProblem(product.failure(error).message),
      },
    );
  }

  if (token === undefined) {
    return (
      <Page title={t("reset.title")}>
        <Alert role="alert">
          <AlertDescription>{t("signIn.error.invalid_reset_link")}</AlertDescription>
        </Alert>
        <Link to="forgotPassword" className={buttonVariants({ size: "lg", className: "w-fit" })}>
          {t("forgot.submit")}
        </Link>
      </Page>
    );
  }

  if (saved) {
    const openApp = opensPhoneApp(userAgent);
    return (
      <Page title={t("reset.title")}>
        <Alert role="status">
          <AlertDescription>{t("reset.done")}</AlertDescription>
        </Alert>
        {openApp ? (
          <a href={appLink} className={buttonVariants({ size: "lg", className: "w-fit" })}>
            {t("accountPage.open")}
          </a>
        ) : null}
        <Link
          to="signIn"
          className={buttonVariants({
            variant: openApp ? "outline" : "default",
            size: "lg",
            className: "w-fit",
          })}
        >
          {t("signIn.submit")}
        </Link>
      </Page>
    );
  }

  return (
    <Page title={t("reset.title")}>
      <Card>
        <CardContent>
          <form noValidate onSubmit={submit} aria-label={t("reset.title")} className="grid gap-4">
            <TextField
              label={t("reset.password")}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                setProblem(undefined);
              }}
              description={t("signUp.passwordHint")}
              focusOnMount
            />
            <FormProblem message={problem} />
            <div>
              <Button size="lg" type="submit" loading={resetPassword.isPending}>
                {t("reset.submit")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link
        to="forgotPassword"
        className={buttonVariants({ variant: "outline", size: "lg", className: "w-fit" })}
      >
        {t("forgot.title")}
      </Link>
    </Page>
  );
}
