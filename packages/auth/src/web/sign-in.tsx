import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { Button, TextField } from "@quintal/ui/web";
import { useState, type FormEvent } from "react";
import { wordsFor, type AccountFailure, type AccountMutation } from "../client/screen-product.ts";
import type { Credentials, Session, SignInResult, TwoFactorCode } from "../contracts/schemas.ts";
import type { AccountPages } from "./pages.ts";
import { failsOnEmail, FormProblem } from "./problem.tsx";
import type { SignInStart } from "./sign-up.tsx";
import { SocialButtons, useProviderSignIn, type SocialSignIn } from "./social.tsx";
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
  const { product, Page, Link } = pages;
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
      <Link to="signUp" className={buttonVariants({ variant: "link", className: "w-fit" })}>
        {t("signIn.toSignUp")}
      </Link>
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<AccountFailure>();
  const emailFailed = failsOnEmail(problem);
  const providerSignIn = useProviderSignIn(social, product, onStart);
  const busy = signIn.isPending || providerSignIn.working !== undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setProblem(undefined);
    onStart?.("email");
    signIn.mutate(
      { email: email.trim(), password },
      {
        onSuccess: (result) => {
          if ("account" in result) onSignedIn();
          else onCodeNeeded();
        },
        onError: (error) => setProblem(product.failure(error)),
      },
    );
  }

  return (
    <form noValidate onSubmit={submit} aria-label={t("signIn.title")} className="grid gap-4">
      {social ? (
        <SocialButtons social={social} product={product} signIn={providerSignIn} busy={busy} />
      ) : null}
      <TextField
        label={t("signIn.email")}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(value) => {
          setEmail(value);
          setProblem(undefined);
        }}
        invalid={emailFailed}
        focusOnMount
      />
      {emailFailed ? <FormProblem message={problem?.message} /> : null}
      <TextField
        label={t("signIn.password")}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(value) => {
          setPassword(value);
          setProblem(undefined);
        }}
        invalid={problem !== undefined && !emailFailed}
      />
      {emailFailed ? null : <FormProblem message={problem?.message} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" type="submit" disabled={busy} loading={signIn.isPending}>
          {t("signIn.submit")}
        </Button>
        <Link to="forgotPassword" className={buttonVariants({ variant: "ghost" })}>
          {t("signIn.forgot")}
        </Link>
      </div>
    </form>
  );
}

export interface TwoStepCodeFormProps {
  product: WebAccountScreenProduct;
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
}

export function TwoStepCodeForm({ product, verifyTwoFactor, onSignedIn }: TwoStepCodeFormProps) {
  const t = wordsFor(product);
  const [code, setCode] = useState("");
  const [codeProblem, setCodeProblem] = useState<string>();

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifyTwoFactor.isPending) return;
    setCodeProblem(undefined);
    verifyTwoFactor.mutate(
      { code },
      {
        onSuccess: () => onSignedIn(),
        onError: (error) => setCodeProblem(product.failure(error).message),
      },
    );
  }

  return (
    <form noValidate onSubmit={submitCode} aria-label={t("twoStep.title")} className="grid gap-4">
      <p className="text-muted-foreground">{t("twoStep.codeLead")}</p>
      <TextField
        label={t("twoStep.code")}
        type="code"
        autoComplete="one-time-code"
        value={code}
        onChange={(value) => {
          setCode(value);
          setCodeProblem(undefined);
        }}
        invalid={codeProblem !== undefined}
        focusOnMount
      />
      <FormProblem message={codeProblem} />
      <div>
        <Button size="lg" type="submit" loading={verifyTwoFactor.isPending}>
          {t("twoStep.continue")}
        </Button>
      </div>
    </form>
  );
}
