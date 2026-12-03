import { useSignIn } from "@tastik/client";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { TextField } from "../../ui/text-field.tsx";
import { accountFailure } from "./failure.ts";

const route = getRouteApi("/sign-in");

export function SignInScreen() {
  const { t } = useLanguage();
  const { next, ended } = route.useSearch();
  const router = useRouter();
  const signingIn = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingIn.isPending) return;
    signingIn.mutate(
      { email: email.trim(), password },
      { onSuccess: () => void router.navigate({ href: next ?? "/", replace: true }) },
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
            <p className="text-muted-foreground">{t("signIn.lead")}</p>
            <TextField
              label={t("signIn.email")}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(value) => {
                setEmail(value);
                signingIn.reset();
              }}
              focusOnMount
            />
            <TextField
              label={t("signIn.password")}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                signingIn.reset();
              }}
              invalid={signingIn.isError}
            />
            {signingIn.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {t(accountFailure(signingIn.error))}
              </p>
            ) : null}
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
