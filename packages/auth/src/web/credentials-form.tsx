import { Button, hasError, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { refusedForEmail } from "../client/account-failure.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import { credentialsSchema, type Credentials, type SocialProvider } from "../contracts/schemas.ts";
import { SocialButtons, useProviderSignIn, type SocialSignIn } from "./social.tsx";
import type { WebAccountScreenProduct } from "./wording.ts";

export type SignInStart = SocialProvider | "email";

export function CredentialsForm<Result>({
  product,
  title,
  submitLabel,
  newPassword,
  send,
  onSent,
  social,
  onStart,
  children,
}: {
  product: WebAccountScreenProduct;
  title: string;
  submitLabel: string;
  newPassword: boolean;
  send: AccountMutation<Credentials, Result>;
  onSent: (result: Result) => void;
  social: SocialSignIn | undefined;
  onStart: ((method: SignInStart) => void) | undefined;
  children?: ReactNode;
}) {
  const t = wordsFor(product);
  const providerSignIn = useProviderSignIn(social, product, onStart);
  const busy = send.isPending || providerSignIn.working !== undefined;
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: credentialsSchema },
    onSubmit: ({ value }) => {
      onStart?.("email");
      send.mutate(value, { onSuccess: onSent });
    },
  });
  const failure = send.isError ? product.problem(send.error) : undefined;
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
      {social ? (
        <SocialButtons social={social} product={product} signIn={providerSignIn} busy={busy} />
      ) : null}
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
