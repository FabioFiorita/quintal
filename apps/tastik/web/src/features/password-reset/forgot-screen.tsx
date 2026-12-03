import { useRequestPasswordReset } from "@tastik/client";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { TextField } from "../../ui/text-field.tsx";
import { accountFailure } from "../sign-in/failure.ts";

export function ForgotPasswordScreen() {
  const { t } = useLanguage();
  const requesting = useRequestPasswordReset();
  const [email, setEmail] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requesting.isPending) return;
    requesting.mutate({ email: email.trim() });
  }

  return (
    <AppPage title={t("forgot.title")}>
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
                requesting.reset();
              }}
              focusOnMount
            />
            {requesting.isSuccess ? (
              <p role="status" className="text-muted-foreground">
                {t("forgot.sent", { email: requesting.variables.email })}
              </p>
            ) : null}
            {requesting.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {t(accountFailure(requesting.error))}
              </p>
            ) : null}
            <div>
              <Button size="lg" type="submit" disabled={requesting.isPending}>
                {t("forgot.submit")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link to="/sign-in" className={buttonVariants({ variant: "link", className: "w-fit" })}>
        {t("forgot.back")}
      </Link>
    </AppPage>
  );
}
