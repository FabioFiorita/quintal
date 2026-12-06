import { Button, FormScreen, Text, TextField, TextLink } from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  emailErrorCodes,
  emailSchema,
  passwordLength,
  type Credentials,
  type IdTokenSignIn,
  type RequestPasswordReset,
  type Session,
  type SignInResult,
  type SocialProvider,
  type TwoFactorCode,
} from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { AccountScreenProduct } from "./wording.ts";

type Mode = "signIn" | "signUp" | "forgot" | "code";

export type SocialCredential = Omit<IdTokenSignIn, "provider">;

export interface SocialSignIn {
  providers: readonly SocialProvider[];
  credential: (provider: SocialProvider) => Promise<SocialCredential | null>;
  signIn: AccountMutation<IdTokenSignIn, Session>;
}

const socialLabels = {
  apple: "signIn.withApple",
  google: "signIn.withGoogle",
} as const satisfies Record<SocialProvider, string>;

export interface SignInScreenProps {
  product: AccountScreenProduct;
  signIn: AccountMutation<Credentials, SignInResult>;
  signUp: AccountMutation<Credentials, Session>;
  requestPasswordReset: AccountMutation<RequestPasswordReset>;
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
  brand?: { name: string; logo: ReactNode };
  social?: SocialSignIn;
}

export function SignInScreen({
  product,
  signIn,
  signUp,
  requestPasswordReset,
  verifyTwoFactor,
  onSignedIn,
  brand,
  social,
}: SignInScreenProps) {
  const t = wordsFor(product);
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [emailProblem, setEmailProblem] = useState<string>();
  const [resetSentTo, setResetSentTo] = useState<string>();
  const [askingProvider, setAskingProvider] = useState(false);
  const [socialProblem, setSocialProblem] = useState<string>();
  const busy =
    askingProvider ||
    social?.signIn.isPending === true ||
    signIn.isPending ||
    signUp.isPending ||
    requestPasswordReset.isPending ||
    verifyTwoFactor.isPending;

  function switchTo(next: Mode) {
    setMode(next);
    setProblem(undefined);
    setEmailProblem(undefined);
    setResetSentTo(undefined);
    setSocialProblem(undefined);
  }

  function validEmail() {
    const valid = emailSchema.safeParse(email.trim());
    setEmailProblem(valid.success ? undefined : t("signIn.error.invalid_email"));
    return valid.success ? valid.data : undefined;
  }

  function submitCode() {
    if (busy) return;
    setProblem(undefined);
    verifyTwoFactor.mutate(
      { code },
      {
        onSuccess: () => onSignedIn(),
        onError: (error) => setProblem(product.failure(error).message),
      },
    );
  }

  async function continueWith(provider: SocialProvider) {
    if (busy || !social) return;
    setProblem(undefined);
    setEmailProblem(undefined);
    setSocialProblem(undefined);
    setAskingProvider(true);
    const credential = await social
      .credential(provider)
      .catch((error: unknown) => {
        setSocialProblem(product.failure(error).message);
        return null;
      })
      .finally(() => setAskingProvider(false));
    if (!credential) return;
    social.signIn.mutate(
      { provider, ...credential },
      {
        onSuccess: () => onSignedIn(),
        onError: (error) => setSocialProblem(product.failure(error).message),
      },
    );
  }

  function submit() {
    if (busy) return;
    setProblem(undefined);
    setSocialProblem(undefined);
    const address = validEmail();
    if (address === undefined) return;
    const onError = (error: unknown) => {
      const failure = product.failure(error);
      const aboutEmail = emailErrorCodes.some((code) => code === failure.code);
      (aboutEmail ? setEmailProblem : setProblem)(failure.message);
    };
    if (mode === "forgot") {
      requestPasswordReset.mutate(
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
      signUp.mutate(credentials, { onSuccess: () => onSignedIn(), onError });
      return;
    }
    signIn.mutate(credentials, {
      onSuccess: (result) => {
        if ("account" in result) onSignedIn();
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
          keyboard="accountEmail"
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
      {brand ? (
        <View accessible accessibilityRole="image" accessibilityLabel={brand.name}>
          {brand.logo}
        </View>
      ) : null}
      {signingUp ? <Text variant="quiet">{t("signUp.lead")}</Text> : null}
      {social?.providers.map((provider) => (
        <Button
          key={provider}
          kind="secondary"
          label={t(socialLabels[provider])}
          onPress={() => void continueWith(provider)}
          disabled={busy}
        />
      ))}
      {socialProblem ? <Text variant="error">{socialProblem}</Text> : null}
      <TextField
        label={t("signIn.email")}
        value={email}
        onChange={setEmail}
        placeholder={t("signIn.emailPlaceholder")}
        keyboard="accountEmail"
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
