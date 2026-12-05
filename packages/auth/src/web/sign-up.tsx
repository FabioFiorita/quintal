import { Button, buttonVariants } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { TextField } from "@quintal/ui/web";
import { useState, type FormEvent } from "react";
import { wordsFor, type AccountFailure, type AccountMutation } from "../client/screen-product.ts";
import type { Credentials, Session } from "../contracts/schemas.ts";
import type { AccountPages } from "./pages.ts";
import { failsOnEmail, FormProblem } from "./problem.tsx";
import { SocialButtons, type SocialSignIn } from "./social.tsx";

export interface SignUpScreenProps {
  pages: AccountPages;
  signUp: AccountMutation<Credentials, Session>;
  onSignedIn: () => void;
  social?: SocialSignIn;
}

export function SignUpScreen({
  pages: { product, Page, Link },
  signUp,
  onSignedIn,
  social,
}: SignUpScreenProps) {
  const t = wordsFor(product);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<AccountFailure>();
  const emailFailed = failsOnEmail(problem);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signUp.isPending) return;
    setProblem(undefined);
    signUp.mutate(
      { email: email.trim(), password },
      {
        onSuccess: () => onSignedIn(),
        onError: (error) => setProblem(product.failure(error)),
      },
    );
  }

  return (
    <Page title={t("signUp.title")}>
      <Card>
        <CardContent>
          <form noValidate onSubmit={submit} aria-label={t("signUp.title")} className="grid gap-4">
            <p className="text-muted-foreground">{t("signUp.lead")}</p>
            {social ? (
              <SocialButtons social={social} product={product} disabled={signUp.isPending} />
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
              autoComplete="new-password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                setProblem(undefined);
              }}
              description={t("signUp.passwordHint")}
            />
            {emailFailed ? null : <FormProblem message={problem?.message} />}
            <div>
              <Button size="lg" type="submit" disabled={signUp.isPending}>
                {t("signUp.submit")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Link to="signIn" className={buttonVariants({ variant: "link", className: "w-fit" })}>
        {t("signUp.toSignIn")}
      </Link>
    </Page>
  );
}
