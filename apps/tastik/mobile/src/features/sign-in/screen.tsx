import {
  TastikApiError,
  useRequestPasswordReset,
  useSignIn,
  useSignUp,
  useVerifyTwoFactor,
} from "@tastik/client";
import { emailErrorCodes, emailSchema, passwordLength } from "@quintal/auth/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.tsx";
import { Button, FormScreen, Text, TextField, TextLink, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

type Mode = "signIn" | "signUp" | "forgot" | "code";

export function SignInScreen() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const signIn = useSignIn();
  const signUp = useSignUp();
  const requestReset = useRequestPasswordReset();
  const verifying = useVerifyTwoFactor();
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [emailProblem, setEmailProblem] = useState<string>();
  const [resetSentTo, setResetSentTo] = useState<string>();
  const busy =
    signIn.isPending || signUp.isPending || requestReset.isPending || verifying.isPending;

  function switchTo(next: Mode) {
    setMode(next);
    setProblem(undefined);
    setEmailProblem(undefined);
    setResetSentTo(undefined);
  }

  function validEmail() {
    const valid = emailSchema.safeParse(email.trim());
    setEmailProblem(valid.success ? undefined : t("signIn.error.invalid_email"));
    return valid.success ? valid.data : undefined;
  }

  function submitCode() {
    if (busy) return;
    setProblem(undefined);
    verifying.mutate(
      { code },
      {
        onSuccess: () => analytics.signedIn(),
        onError: (error) => setProblem(problemMessage(t, error)),
      },
    );
  }

  function submit() {
    if (busy) return;
    setProblem(undefined);
    const address = validEmail();
    if (address === undefined) return;
    const onError = (error: unknown) => {
      const aboutEmail =
        error instanceof TastikApiError &&
        emailErrorCodes.some((code) => code === error.body.error);
      (aboutEmail ? setEmailProblem : setProblem)(problemMessage(t, error));
    };
    if (mode === "forgot") {
      requestReset.mutate(
        { email: address },
        { onSuccess: () => setResetSentTo(address), onError },
      );
      return;
    }
    if (mode === "signUp" && password.length < passwordLength.min) {
      setProblem(t("signIn.error.invalid_password"));
      return;
    }
    const credentials = { email: address, password };
    if (mode === "signUp") {
      signUp.mutate(credentials, { onSuccess: () => analytics.signedIn(), onError });
      return;
    }
    signIn.mutate(credentials, {
      onSuccess: (result) => {
        if ("account" in result) analytics.signedIn();
        else switchTo("code");
      },
      onError,
    });
  }

  if (mode === "code") {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: t("twoStep.title") }} />
        <Text variant="quiet">{t("twoStep.codeLead")}</Text>
        <TextField
          label={t("twoStep.code")}
          value={code}
          onChange={setCode}
          keyboard="oneTimeCode"
          onSubmit={submitCode}
          error={problem}
          autoFocus
        />
        <Button label={t("twoStep.continue")} onPress={submitCode} disabled={busy} />
        <TextLink label={t("forgot.back")} onPress={() => switchTo("signIn")} />
      </FormScreen>
    );
  }

  if (mode === "forgot") {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: t("forgot.title") }} />
        <Text variant="quiet">{t("forgot.lead")}</Text>
        <TextField
          label={t("signIn.email")}
          value={email}
          onChange={setEmail}
          placeholder={t("signIn.emailPlaceholder")}
          keyboard="email"
          onSubmit={submit}
          error={emailProblem ?? problem}
          autoFocus
        />
        {resetSentTo ? <Text>{t("forgot.sent", { email: resetSentTo })}</Text> : null}
        <Button label={t("forgot.submit")} onPress={submit} disabled={busy} />
        <TextLink label={t("forgot.back")} onPress={() => switchTo("signIn")} />
      </FormScreen>
    );
  }

  const signingUp = mode === "signUp";
  return (
    <FormScreen>
      <Stack.Screen options={{ title: signingUp ? t("signUp.title") : t("signIn.title") }} />
      {signingUp ? <Text variant="quiet">{t("signUp.lead")}</Text> : null}
      <TextField
        label={t("signIn.email")}
        value={email}
        onChange={setEmail}
        placeholder={t("signIn.emailPlaceholder")}
        keyboard="email"
        error={emailProblem}
        autoFocus
      />
      <TextField
        label={t("signIn.password")}
        value={password}
        onChange={setPassword}
        keyboard={signingUp ? "newPassword" : "password"}
        onSubmit={submit}
        error={problem}
      />
      {signingUp ? <Text variant="quiet">{t("signUp.passwordHint")}</Text> : null}
      <Button
        label={signingUp ? t("signUp.submit") : t("signIn.submit")}
        onPress={submit}
        disabled={busy}
      />
      {signingUp ? null : (
        <TextLink label={t("signIn.forgot")} onPress={() => switchTo("forgot")} />
      )}
      <TextLink
        label={signingUp ? t("signUp.toSignIn") : t("signIn.toSignUp")}
        onPress={() => switchTo(signingUp ? "signIn" : "signUp")}
      />
    </FormScreen>
  );
}
