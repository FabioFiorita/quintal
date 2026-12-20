import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { FieldError } from "@quintal/ui/shadcn/field";
import { Button, fieldErrors, hasError, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import {
  twoFactorCodeSchema,
  type Credentials,
  type Session,
  type SignInResult,
  type TwoFactorCode,
} from "../contracts/schemas.ts";
import { CredentialsForm, type SignInStart } from "./credentials-form.tsx";
import type { AccountPages } from "./pages.ts";
import type { SocialSignIn } from "./social.tsx";
import type { WebAccountScreenProduct } from "./wording.ts";

export interface SignInScreenProps {
  pages: AccountPages;
  signIn: AccountMutation<Credentials, SignInResult>;
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
  ended?: boolean;
  social?: SocialSignIn;
}

export function SignInScreen({
  pages,
  signIn,
  verifyTwoFactor,
  onSignedIn,
  ended,
  social,
}: SignInScreenProps) {
  const { product, Page } = pages;
  const t = wordsFor(product);
  const [askingForCode, setAskingForCode] = useState(false);

  if (askingForCode) {
    return (
      <Page title={t("twoStep.title")}>
        <Card>
          <CardContent>
            <TwoStepCodeForm
              product={product}
              verifyTwoFactor={verifyTwoFactor}
              onSignedIn={onSignedIn}
            />
          </CardContent>
        </Card>
      </Page>
    );
  }

  return (
    <Page title={t("signIn.title")}>
      {ended ? (
        <Alert role="status">
          <AlertDescription>{t("signIn.ended")}</AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardContent>
          <SignInForm
            pages={pages}
            signIn={signIn}
            social={social}
            onSignedIn={onSignedIn}
            onCodeNeeded={() => setAskingForCode(true)}
          />
        </CardContent>
      </Card>
    </Page>
  );
}

export interface SignInFormProps {
  pages: Pick<AccountPages, "product" | "Link">;
  signIn: AccountMutation<Credentials, SignInResult>;
  onSignedIn: () => void;
  onCodeNeeded: () => void;
  social?: SocialSignIn;
  onStart?: (method: SignInStart) => void;
}

export function SignInForm({
  pages: { product, Link },
  signIn,
  onSignedIn,
  onCodeNeeded,
  social,
  onStart,
}: SignInFormProps) {
  const t = wordsFor(product);
  return (
    <CredentialsForm
      product={product}
      title={t("signIn.title")}
      submitLabel={t("signIn.submit")}
      newPassword={false}
      send={signIn}
      onSent={(result) => {
        if ("account" in result) onSignedIn();
        else onCodeNeeded();
      }}
      social={social}
      onStart={onStart}
    >
      <Link
        to="forgotPassword"
        className="-mt-2 justify-self-end text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        {t("signIn.forgot")}
      </Link>
    </CredentialsForm>
  );
}

export interface TwoStepCodeFormProps {
  product: WebAccountScreenProduct;
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
}

export function TwoStepCodeForm({ product, verifyTwoFactor, onSignedIn }: TwoStepCodeFormProps) {
  const t = wordsFor(product);
  const errorId = useId();
  const form = useForm({
    defaultValues: { code: "" },
    validators: { onSubmit: ({ value }) => fieldErrors(twoFactorCodeSchema.safeParse(value)) },
    onSubmit: ({ value }) => {
      const parsed = twoFactorCodeSchema.safeParse(value);
      if (parsed.success) verifyTwoFactor.mutate(parsed.data, { onSuccess: () => onSignedIn() });
    },
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!verifyTwoFactor.isPending) void form.handleSubmit();
      }}
      aria-label={t("twoStep.title")}
      className="grid gap-4"
    >
      <p className="text-muted-foreground">{t("twoStep.codeLead")}</p>
      <form.Field name="code">
        {(field) => {
          const problem = hasError(field.state.meta)
            ? t("signIn.error.wrong_code")
            : verifyTwoFactor.isError
              ? product.failure(verifyTwoFactor.error).message
              : undefined;
          return (
            <>
              <TextField
                label={t("twoStep.code")}
                type="code"
                autoComplete="one-time-code"
                value={field.state.value}
                onChange={(value) => {
                  field.handleChange(value);
                  if (verifyTwoFactor.isError) verifyTwoFactor.reset();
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
      <div>
        <Button size="lg" type="submit" loading={verifyTwoFactor.isPending}>
          {t("twoStep.continue")}
        </Button>
      </div>
    </form>
  );
}
