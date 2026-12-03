import { useResetPassword } from "@tastik/client";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { TextField } from "../../ui/text-field.tsx";
import { accountFailure } from "../sign-in/failure.ts";

const route = getRouteApi("/reset-password");

export function ResetPasswordScreen() {
  const { t } = useLanguage();
  const { token } = route.useSearch();
  const resetting = useResetPassword();
  const [password, setPassword] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resetting.isPending) return;
    resetting.mutate({ token: token ?? "", password });
  }

  if (token === undefined) {
    return (
      <AppPage title={t("reset.title")}>
        <Alert role="alert">
          <AlertDescription>{t("signIn.error.invalid_reset_link")}</AlertDescription>
        </Alert>
        <Link to="/forgot-password" className={buttonVariants({ size: "lg", className: "w-fit" })}>
          {t("forgot.submit")}
        </Link>
      </AppPage>
    );
  }

  if (resetting.isSuccess) {
    return (
      <AppPage title={t("reset.title")}>
        <Alert role="status">
          <AlertDescription>{t("reset.done")}</AlertDescription>
        </Alert>
        <Link to="/sign-in" className={buttonVariants({ size: "lg", className: "w-fit" })}>
          {t("signIn.submit")}
        </Link>
      </AppPage>
    );
  }

  return (
    <AppPage title={t("reset.title")}>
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
                resetting.reset();
              }}
              description={t("signUp.passwordHint")}
              focusOnMount
            />
            {resetting.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {t(accountFailure(resetting.error))}
              </p>
            ) : null}
            <div>
              <Button size="lg" type="submit" disabled={resetting.isPending}>
                {t("reset.submit")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link
        to="/forgot-password"
        className={buttonVariants({ variant: "link", className: "w-fit" })}
      >
        {t("forgot.title")}
      </Link>
    </AppPage>
  );
}
