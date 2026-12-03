import { useRequestPasswordReset, useSignIn, useSignUp } from "@tastik/client";
import { emailSchema, passwordLength } from "@tastik/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.tsx";
import { Button, FormScreen, Text, TextField, TextLink, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

type Mode = "signIn" | "signUp" | "forgot";

export function SignInScreen() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const signIn = useSignIn();
  const signUp = useSignUp();
  const requestReset = useRequestPasswordReset();
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [resetSentTo, setResetSentTo] = useState<string>();
  const busy = signIn.isPending || signUp.isPending || requestReset.isPending;

  function switchTo(next: Mode) {
    setMode(next);
    setProblem(undefined);
    setResetSentTo(undefined);
  }

  function validEmail() {
    const valid = emailSchema.safeParse(email.trim());
    if (!valid.success) setProblem(t("signIn.error.invalid_email"));
    return valid.success ? valid.data : undefined;
  }

  function submit() {
    const address = validEmail();
    if (address === undefined || busy) return;
    setProblem(undefined);
    const onError = (error: unknown) => setProblem(problemMessage(t, error));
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
    const onSuccess = () => analytics.signedIn();
    if (mode === "signUp") signUp.mutate(credentials, { onSuccess, onError });
    else signIn.mutate(credentials, { onSuccess, onError });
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
          error={problem}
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
      <Text variant="quiet">{signingUp ? t("signUp.lead") : t("signIn.lead")}</Text>
      <TextField
        label={t("signIn.email")}
        value={email}
        onChange={setEmail}
        placeholder={t("signIn.emailPlaceholder")}
        keyboard="email"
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
