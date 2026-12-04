import { useSignIn, useVerifyTwoFactor } from "@tastik/client";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { TextField } from "../../ui/text-field.tsx";
import { accountFailure, failsOnEmail } from "./failure.ts";

const route = getRouteApi("/sign-in");

export function SignInScreen() {
  const { t } = useLanguage();
  const { next, ended } = route.useSearch();
  const router = useRouter();
  const signingIn = useSignIn();
  const verifying = useVerifyTwoFactor();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [askingForCode, setAskingForCode] = useState(false);
  const goOn = () => void router.navigate({ href: next ?? "/", replace: true });
  const emailFailed = signingIn.isError && failsOnEmail(signingIn.error);
  const problem = signingIn.isError ? (
    <p role="alert" className="text-sm text-destructive">
      {t(accountFailure(signingIn.error))}
    </p>
  ) : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingIn.isPending) return;
    signingIn.mutate(
      { email: email.trim(), password },
      {
        onSuccess: (result) => {
          if ("account" in result) goOn();
          else setAskingForCode(true);
        },
      },
    );
  }

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifying.isPending) return;
    verifying.mutate({ code }, { onSuccess: goOn });
  }

  if (askingForCode) {
    return (
      <AppPage title={t("twoStep.title")}>
        <Card>
          <CardContent>
            <form
              noValidate
              onSubmit={submitCode}
              aria-label={t("twoStep.title")}
              className="grid gap-4"
            >
              <p className="text-muted-foreground">{t("twoStep.codeLead")}</p>
              <TextField
                label={t("twoStep.code")}
                type="code"
                autoComplete="one-time-code"
                value={code}
                onChange={(value) => {
                  setCode(value);
                  verifying.reset();
                }}
                invalid={verifying.isError}
                focusOnMount
              />
              {verifying.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {t(accountFailure(verifying.error))}
                </p>
              ) : null}
              <div>
                <Button size="lg" type="submit" disabled={verifying.isPending}>
                  {t("twoStep.continue")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </AppPage>
    );
  }

  return (
    <AppPage title={t("signIn.title")}>
      {ended ? (
        <Alert role="status">
          <AlertDescription>{t("signIn.ended")}</AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardContent>
          <form noValidate onSubmit={submit} aria-label={t("signIn.title")} className="grid gap-4">
            <TextField
              label={t("signIn.email")}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(value) => {
                setEmail(value);
                signingIn.reset();
              }}
              invalid={emailFailed}
              focusOnMount
            />
            {emailFailed ? problem : null}
            <TextField
              label={t("signIn.password")}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                signingIn.reset();
              }}
              invalid={signingIn.isError && !emailFailed}
            />
            {emailFailed ? null : problem}
            <div className="flex flex-wrap items-center gap-2">
              <Button size="lg" type="submit" disabled={signingIn.isPending}>
                {t("signIn.submit")}
              </Button>
              <Link to="/forgot-password" className={buttonVariants({ variant: "ghost" })}>
                {t("signIn.forgot")}
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link
        to="/sign-up"
        search={{ next }}
        className={buttonVariants({ variant: "link", className: "w-fit" })}
      >
        {t("signIn.toSignUp")}
      </Link>
    </AppPage>
  );
}
