import { useSendSignInCode, useSignIn } from "@tastik/client";
import { sendSignInCodeSchema } from "@tastik/contracts";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { Input } from "../../ui/shadcn/input.tsx";
import { signInFailure } from "./failure.ts";

const route = getRouteApi("/sign-in");

function focusOnMount(element: HTMLInputElement | null) {
  element?.focus();
}

export function SignInScreen() {
  const { t } = useLanguage();
  const { next, ended } = route.useSearch();
  const router = useRouter();
  const sending = useSendSignInCode();
  const signingIn = useSignIn();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string>();
  const [resent, setResent] = useState(false);
  const [invalidEmail, setInvalidEmail] = useState(false);

  function sendCode(address: string, again: boolean) {
    sending.mutate(
      { email: address },
      {
        onSuccess: () => {
          setSentTo(address);
          setResent(again);
          setCode("");
          signingIn.reset();
        },
      },
    );
  }

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.isPending) return;
    const parsed = sendSignInCodeSchema.safeParse({ email: email.trim() });
    setInvalidEmail(!parsed.success);
    if (parsed.success) sendCode(parsed.data.email, false);
  }

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sentTo || signingIn.isPending) return;
    signingIn.mutate(
      { email: sentTo, code },
      { onSuccess: () => void router.navigate({ href: next ?? "/", replace: true }) },
    );
  }

  const emailProblem = invalidEmail
    ? t("signIn.error.invalid_email")
    : sending.isError
      ? t(signInFailure(sending.error))
      : undefined;

  return (
    <AppPage title={t("signIn.title")}>
      {ended ? (
        <Alert role="status">
          <AlertDescription>{t("signIn.ended")}</AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardContent>
          {sentTo === undefined ? (
            <form
              noValidate
              onSubmit={submitEmail}
              aria-label={t("signIn.title")}
              className="grid gap-4"
            >
              <p className="text-muted-foreground">{t("signIn.lead")}</p>
              <Input
                ref={focusOnMount}
                value={email}
                onChange={(event) => {
                  setEmail(event.currentTarget.value);
                  setInvalidEmail(false);
                  sending.reset();
                }}
                aria-label={t("signIn.email")}
                placeholder={t("signIn.emailPlaceholder")}
                type="email"
                inputMode="email"
                autoComplete="email"
                aria-invalid={emailProblem !== undefined || undefined}
                aria-description={emailProblem}
              />
              {emailProblem ? (
                <p role="alert" className="text-sm text-destructive">
                  {emailProblem}
                </p>
              ) : null}
              <div>
                <Button size="lg" type="submit" disabled={sending.isPending}>
                  {t("signIn.sendCode")}
                </Button>
              </div>
            </form>
          ) : (
            <form
              noValidate
              onSubmit={submitCode}
              aria-label={t("signIn.title")}
              className="grid gap-4"
            >
              <p role="status" className="text-muted-foreground">
                {resent ? t("signIn.resent") : t("signIn.sent", { email: sentTo })}
              </p>
              <Input
                ref={focusOnMount}
                value={code}
                onChange={(event) => {
                  setCode(event.currentTarget.value);
                  signingIn.reset();
                }}
                aria-label={t("signIn.code")}
                placeholder="123456"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-invalid={signingIn.isError || undefined}
              />
              {signingIn.isError || sending.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {t(signInFailure(signingIn.error ?? sending.error))}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button size="lg" type="submit" disabled={signingIn.isPending}>
                  {t("signIn.submit")}
                </Button>
                <Button
                  variant="ghost"
                  type="button"
                  disabled={sending.isPending}
                  onClick={() => sendCode(sentTo, true)}
                >
                  {t("signIn.resend")}
                </Button>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    setSentTo(undefined);
                    setCode("");
                    signingIn.reset();
                    sending.reset();
                  }}
                >
                  {t("signIn.otherEmail")}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </AppPage>
  );
}
