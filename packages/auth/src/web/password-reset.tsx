import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { FieldError } from "@quintal/ui/shadcn/field";
import { Button, fieldErrors, hasError, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useId } from "react";
import { phoneAppReach } from "../client/describe-device.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import {
  requestPasswordResetSchema,
  resetPasswordSchema,
  type RequestPasswordReset,
  type ResetPassword,
} from "../contracts/schemas.ts";
import type { AccountPages } from "./pages.ts";

export interface ForgotPasswordScreenProps {
  pages: AccountPages;
  requestPasswordReset: AccountMutation<RequestPasswordReset>;
}

function checkedEmail({ email }: RequestPasswordReset) {
  return requestPasswordResetSchema.safeParse({ email: email.trim() });
}

export function ForgotPasswordScreen({
  pages: { product, Page, Link },
  requestPasswordReset,
}: ForgotPasswordScreenProps) {
  const t = wordsFor(product);
  const errorId = useId();
  const form = useForm({
    defaultValues: { email: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(checkedEmail(value)) },
    onSubmit: ({ value }) => {
      const parsed = checkedEmail(value);
      if (parsed.success) requestPasswordReset.mutate(parsed.data);
    },
  });
  const sentTo = requestPasswordReset.isSuccess ? requestPasswordReset.variables?.email : undefined;

  return (
    <Page title={t("forgot.title")}>
      <Card>
        <CardContent>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!requestPasswordReset.isPending) void form.handleSubmit();
            }}
            aria-label={t("forgot.title")}
            className="grid gap-4"
          >
            <p className="text-muted-foreground">{t("forgot.lead")}</p>
            <form.Field name="email">
              {(field) => {
                const problem = hasError(field.state.meta)
                  ? t("signIn.error.invalid_email")
                  : requestPasswordReset.isError
                    ? product.failure(requestPasswordReset.error).message
                    : undefined;
                return (
                  <>
                    <TextField
                      label={t("signIn.email")}
                      type="email"
                      autoComplete="email"
                      value={field.state.value}
                      onChange={(value) => {
                        field.handleChange(value);
                        if (!requestPasswordReset.isPending) requestPasswordReset.reset();
                      }}
                      invalid={problem !== undefined}
                      errorId={problem === undefined ? undefined : errorId}
                      focusOnMount
                    />
                    <FieldError id={errorId}>{problem}</FieldError>
                  </>
                );
              }}
            </form.Field>
            {sentTo === undefined ? null : (
              <p role="status" className="text-muted-foreground">
                {t("forgot.sent", { email: sentTo })}
              </p>
            )}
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
  const errorId = useId();
  const form = useForm({
    defaultValues: { password: "" },
    validators: {
      onSubmit: ({ value }) => fieldErrors(resetPasswordSchema.safeParse({ token, ...value })),
    },
    onSubmit: ({ value }) => {
      const parsed = resetPasswordSchema.safeParse({ token, ...value });
      if (parsed.success) resetPassword.mutate(parsed.data);
    },
  });

  if (!token) {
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

  if (resetPassword.isSuccess) {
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
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!resetPassword.isPending) void form.handleSubmit();
            }}
            aria-label={t("reset.title")}
            className="grid gap-4"
          >
            <form.Field name="password">
              {(field) => {
                const problem = hasError(field.state.meta)
                  ? t("signIn.error.invalid_password")
                  : resetPassword.isError
                    ? product.failure(resetPassword.error).message
                    : undefined;
                return (
                  <>
                    <TextField
                      label={t("reset.password")}
                      type="password"
                      autoComplete="new-password"
                      value={field.state.value}
                      onChange={(value) => {
                        field.handleChange(value);
                        if (resetPassword.isError) resetPassword.reset();
                      }}
                      description={t("signUp.passwordHint")}
                      invalid={problem !== undefined}
                      errorId={problem === undefined ? undefined : errorId}
                      focusOnMount
                    />
                    <FieldError id={errorId}>{problem}</FieldError>
                  </>
                );
              }}
            </form.Field>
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
