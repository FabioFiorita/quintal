import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { Button, hasError, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import type { AccountMutation } from "../client/account-mutation.ts";
import {
  twoFactorCodeSchema,
  type Credentials,
  type Session,
  type SignInFailed,
  type SignInResult,
  type TwoFactorCode,
} from "../contracts/schemas.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import { CredentialsForm, type SignInStart } from "./credentials-form.tsx";
import type { AccountPages } from "./pages.ts";
import type { SocialSignIn } from "./social.tsx";

export interface SignInScreenProps {
  pages: AccountPages;
  signIn: AccountMutation<Credentials, SignInResult>;
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
  ended?: boolean;
  social?: SocialSignIn;
  onFailed?: (failure: SignInFailed) => void;
}

export function SignInScreen({
  pages,
  signIn,
  verifyTwoFactor,
  onSignedIn,
  ended,
  social,
  onFailed,
}: SignInScreenProps) {
  const { Page } = pages;
  const { t } = useWebAccountLanguage();
  const [askingForCode, setAskingForCode] = useState(false);

  if (askingForCode) {
    return (
      <Page title={t("twoStep.title")}>
        <Card>
          <CardContent>
            <TwoStepCodeForm verifyTwoFactor={verifyTwoFactor} onSignedIn={onSignedIn} />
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
            onFailed={onFailed}
          />
        </CardContent>
      </Card>
    </Page>
  );
}

export interface SignInFormProps {
  pages: Pick<AccountPages, "Link">;
  signIn: AccountMutation<Credentials, SignInResult>;
  onSignedIn: () => void;
  onCodeNeeded: () => void;
  social?: SocialSignIn;
  onStart?: (method: SignInStart) => void;
  onFailed?: (failure: SignInFailed) => void;
}

export function SignInForm({
  pages: { Link },
  signIn,
  onSignedIn,
  onCodeNeeded,
  social,
  onStart,
  onFailed,
}: SignInFormProps) {
  const { t } = useWebAccountLanguage();
  return (
    <CredentialsForm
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
      onFailed={onFailed}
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
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
}

export function TwoStepCodeForm({ verifyTwoFactor, onSignedIn }: TwoStepCodeFormProps) {
  const { t, problemText } = useWebAccountLanguage();
  const form = useForm({
    defaultValues: { code: "" },
    validators: { onSubmit: twoFactorCodeSchema },
    onSubmit: ({ value }) => verifyTwoFactor.mutate(value, { onSuccess: () => onSignedIn() }),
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
              ? problemText(verifyTwoFactor.error)
              : undefined;
          return (
            <TextField
              label={t("twoStep.code")}
              type="code"
              autoComplete="one-time-code"
              value={field.state.value}
              onChange={(value) => {
                field.handleChange(value);
                if (verifyTwoFactor.isError) verifyTwoFactor.reset();
              }}
              error={problem}
              focusOnMount
            />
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
