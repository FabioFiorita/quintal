import { FieldError } from "@quintal/ui/shadcn/field";
import { Button, fieldErrors, hasError, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useId, type ReactNode } from "react";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import {
  credentialsSchema,
  emailErrorCodes,
  type Credentials,
  type SocialProvider,
} from "../contracts/schemas.ts";
import { SocialButtons, useProviderSignIn, type SocialSignIn } from "./social.tsx";
import type { WebAccountScreenProduct } from "./wording.ts";

export type SignInStart = SocialProvider | "email";

function checked({ email, password }: Credentials) {
  return credentialsSchema.safeParse({ email: email.trim(), password });
}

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
  const errorId = useId();
  const providerSignIn = useProviderSignIn(social, product, onStart);
  const busy = send.isPending || providerSignIn.working !== undefined;
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(checked(value)) },
    onSubmit: ({ value }) => {
      const credentials = checked(value);
      if (!credentials.success) return;
      onStart?.("email");
      send.mutate(credentials.data, { onSuccess: onSent });
    },
  });
  const failure = send.isError ? product.failure(send.error) : undefined;
  const emailFailure = emailErrorCodes.some((code) => code === failure?.code)
    ? failure?.message
    : undefined;
  const otherFailure = emailFailure === undefined ? failure?.message : undefined;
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
          const problemId = problem === undefined ? undefined : `${errorId}-email`;
          return (
            <>
              <TextField
                label={t("signIn.email")}
                type="email"
                autoComplete="email"
                value={field.state.value}
                onChange={(value) => {
                  field.handleChange(value);
                  forgetFailure();
                }}
                invalid={problem !== undefined}
                errorId={problemId}
                focusOnMount
              />
              <FieldError id={problemId}>{problem}</FieldError>
            </>
          );
        }}
      </form.Field>
      <form.Field name="password">
        {(field) => {
          const problem = hasError(field.state.meta)
            ? t("signIn.error.invalid_password")
            : otherFailure;
          const problemId = problem === undefined ? undefined : `${errorId}-password`;
          return (
            <>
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
                invalid={problem !== undefined}
                errorId={problemId}
              />
              <FieldError id={problemId}>{problem}</FieldError>
            </>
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
