import { Button, hasError, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { refusedForEmail, signInFailureCode } from "../client/account-failure.ts";
import type { AccountMutation } from "../client/account-mutation.ts";
import {
  credentialsSchema,
  type Credentials,
  type SignInFailed,
  type SocialProvider,
} from "../contracts/schemas.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import { SocialButtons, useProviderSignIn, type SocialSignIn } from "./social.tsx";

export type SignInStart = SocialProvider | "email";

export function CredentialsForm<Result>({
  title,
  submitLabel,
  newPassword,
  send,
  onSent,
  social,
  onStart,
  onFailed,
  children,
}: {
  title: string;
  submitLabel: string;
  newPassword: boolean;
  send: AccountMutation<Credentials, Result>;
  onSent: (result: Result) => void;
  social: SocialSignIn | undefined;
  onStart: ((method: SignInStart) => void) | undefined;
  onFailed: ((failure: SignInFailed) => void) | undefined;
  children?: ReactNode;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const providerSignIn = useProviderSignIn(social, onStart, onFailed);
  const busy = send.isPending || providerSignIn.working !== undefined;
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: credentialsSchema },
    onSubmit: ({ value }) => {
      onStart?.("email");
      send.mutate(value, {
        onSuccess: onSent,
        onError: (error) => onFailed?.({ method: "email", code: signInFailureCode(error) }),
      });
    },
  });
  const failure = send.isError ? problemText(send.error) : undefined;
  const aboutEmail = refusedForEmail(send.error);
  const emailFailure = aboutEmail ? failure : undefined;
  const otherFailure = aboutEmail ? undefined : failure;
  const forgetFailure = () => {
    if (send.isError) send.reset();
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) void form.handleSubmit();
      }}
      aria-label={title}
      className="grid gap-4"
    >
      {social ? <SocialButtons social={social} signIn={providerSignIn} busy={busy} /> : null}
      <form.Field name="email">
        {(field) => {
          const problem = hasError(field.state.meta)
            ? t("signIn.error.invalid_email")
            : emailFailure;
          return (
            <TextField
              label={t("signIn.email")}
              type="email"
              autoComplete="email"
              value={field.state.value}
              onChange={(value) => {
                field.handleChange(value);
                forgetFailure();
              }}
              error={problem}
              focusOnMount
            />
          );
        }}
      </form.Field>
      <form.Field name="password">
        {(field) => {
          const problem = hasError(field.state.meta)
            ? t("signIn.error.invalid_password")
            : otherFailure;
          return (
            <TextField
              label={t("signIn.password")}
              type="password"
              autoComplete={newPassword ? "new-password" : "current-password"}
              value={field.state.value}
              onChange={(value) => {
                field.handleChange(value);
                forgetFailure();
              }}
              description={newPassword ? t("signUp.passwordHint") : undefined}
              error={problem}
            />
          );
        }}
      </form.Field>
      {children}
      <div>
        <Button size="lg" type="submit" disabled={busy} loading={send.isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
