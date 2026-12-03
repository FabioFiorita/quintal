import { useSendSignInCode, useSignIn } from "@tastik/client";
import { sendSignInCodeSchema } from "@tastik/contracts";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/button.tsx";
import { Notice } from "../../ui/notice.tsx";
import { TextInput } from "../../ui/text-input.tsx";
import { signInFailure } from "./failure.ts";

const route = getRouteApi("/sign-in");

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
        <Notice tone="status">
          <p>{t("signIn.ended")}</p>
        </Notice>
      ) : null}
      {sentTo === undefined ? (
        <form
          noValidate
          onSubmit={submitEmail}
          aria-label={t("signIn.title")}
          className="grid gap-3 rounded-card bg-card p-5 ring-1 ring-hairline"
        >
          <p className="text-text-quiet">{t("signIn.lead")}</p>
          <TextInput
            value={email}
            onChange={(value) => {
              setEmail(value);
              setInvalidEmail(false);
              sending.reset();
            }}
            label={t("signIn.email")}
            placeholder={t("signIn.emailPlaceholder")}
            type="email"
            inputMode="email"
            autoComplete="email"
            invalid={emailProblem !== undefined}
            description={emailProblem}
            focusOnMount
          />
          {emailProblem ? (
            <p role="alert" className="text-[15px] text-accent">
              {emailProblem}
            </p>
          ) : null}
          <div>
            <Button tone="solid" type="submit" disabled={sending.isPending}>
              {t("signIn.sendCode")}
            </Button>
          </div>
        </form>
      ) : (
        <form
          noValidate
          onSubmit={submitCode}
          aria-label={t("signIn.title")}
          className="grid gap-3 rounded-card bg-card p-5 ring-1 ring-hairline"
        >
          <p role="status" className="text-text-quiet">
            {resent ? t("signIn.resent") : t("signIn.sent", { email: sentTo })}
          </p>
          <TextInput
            value={code}
            onChange={(value) => {
              setCode(value);
              signingIn.reset();
            }}
            label={t("signIn.code")}
            placeholder="123456"
            inputMode="numeric"
            autoComplete="one-time-code"
            invalid={signingIn.isError}
            focusOnMount
          />
          {signingIn.isError || sending.isError ? (
            <p role="alert" className="text-[15px] text-accent">
              {t(signInFailure(signingIn.error ?? sending.error))}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button tone="solid" type="submit" disabled={signingIn.isPending}>
              {t("signIn.submit")}
            </Button>
            <Button
              tone="quiet"
              type="button"
              disabled={sending.isPending}
              onClick={() => sendCode(sentTo, true)}
            >
              {t("signIn.resend")}
            </Button>
            <Button
              tone="quiet"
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
    </AppPage>
  );
}
