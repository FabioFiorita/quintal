import { useSignUp } from "@tastik/client";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { TextField } from "../../ui/text-field.tsx";
import { accountFailure, failsOnEmail } from "../sign-in/failure.ts";

const route = getRouteApi("/sign-up");

export function SignUpScreen() {
  const { t } = useLanguage();
  const { next } = route.useSearch();
  const router = useRouter();
  const signingUp = useSignUp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailFailed = signingUp.isError && failsOnEmail(signingUp.error);
  const problem = signingUp.isError ? (
    <p role="alert" className="text-sm text-destructive">
      {t(accountFailure(signingUp.error))}
    </p>
  ) : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingUp.isPending) return;
    signingUp.mutate(
      { email: email.trim(), password },
      { onSuccess: () => void router.navigate({ href: next ?? "/", replace: true }) },
    );
  }

  return (
    <AppPage title={t("signUp.title")}>
      <Card>
        <CardContent>
          <form noValidate onSubmit={submit} aria-label={t("signUp.title")} className="grid gap-4">
            <p className="text-muted-foreground">{t("signUp.lead")}</p>
            <TextField
              label={t("signIn.email")}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(value) => {
                setEmail(value);
                signingUp.reset();
              }}
              invalid={emailFailed}
              focusOnMount
            />
            {emailFailed ? problem : null}
            <TextField
              label={t("signIn.password")}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                signingUp.reset();
              }}
              description={t("signUp.passwordHint")}
            />
            {emailFailed ? null : problem}
            <div>
              <Button size="lg" type="submit" disabled={signingUp.isPending}>
                {t("signUp.submit")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link
        to="/sign-in"
        search={{ next }}
        className={buttonVariants({ variant: "link", className: "w-fit" })}
      >
        {t("signUp.toSignIn")}
      </Link>
    </AppPage>
  );
}
