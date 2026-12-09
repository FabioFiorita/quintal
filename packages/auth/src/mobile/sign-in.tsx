import {
  Button,
  FormScreen,
  MainAction,
  ProviderButton,
  SecondaryAction,
  Text,
  TextField,
  TextLink,
} from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  emailErrorCodes,
  emailSchema,
  passwordLength,
  socialProviders,
  type Credentials,
  type IdTokenSignIn,
  type RequestPasswordReset,
  type Session,
  type SignInResult,
  type SocialProvider,
  type TwoFactorCode,
} from "../contracts/schemas.ts";
import { wordsFor, type AccountMutation } from "../client/screen-product.ts";
import type { NativeSignIn } from "../native-sign-in/native-sign-in.ts";
import type { AccountScreenProduct } from "./wording.ts";
import { nativeSignInProblem } from "./native-problem.ts";

export type SignInMode = "signIn" | "signUp";
type Mode = SignInMode;

export type SignInStart = SocialProvider | "email";

export type { SocialCredential } from "../native-sign-in/native-sign-in.ts";

export interface SocialSignIn extends NativeSignIn {
  signIn: AccountMutation<IdTokenSignIn, Session>;
}

const socialLabels = {
  apple: "signIn.withApple",
  google: "signIn.withGoogle",
} as const satisfies Record<SocialProvider, string>;

export interface SignInFormProps {
  product: AccountScreenProduct;
  signIn: AccountMutation<Credentials, SignInResult>;
  signUp: AccountMutation<Credentials, Session>;
  onSignedIn: () => void;
  onForgotPassword: (email: string) => void;
  onCodeNeeded: () => void;
  social?: SocialSignIn;
  startIn?: SignInMode;
  onModeChange?: (mode: SignInMode) => void;
  /** The first run's account step can switch to signing up; the sign-in screen can't, so nobody skips the first run. */
  canSignUp?: boolean;
  onStart?: (method: SignInStart) => void;
}

export interface SignInScreenProps extends Omit<SignInFormProps, "startIn" | "onModeChange"> {
  brand?: { name: string; logo: ReactNode };
}

function useEmailField(product: AccountScreenProduct, initial = "") {
  const t = wordsFor(product);
  const [email, setEmail] = useState(initial);
  const [emailProblem, setEmailProblem] = useState<string>();

  function validEmail() {
    const valid = emailSchema.safeParse(email.trim());
    setEmailProblem(valid.success ? undefined : t("signIn.error.invalid_email"));
    return valid.success ? valid.data : undefined;
  }

  return { email, setEmail, emailProblem, setEmailProblem, validEmail };
}

export function SignInScreen({ brand, ...form }: SignInScreenProps) {
  const t = wordsFor(form.product);
  const [mode, setMode] = useState<Mode>("signIn");
  return (
    <FormScreen>
      <Stack.Screen
        options={{ title: mode === "signUp" ? t("signUp.title") : t("signIn.title") }}
      />
      {brand ? (
        <View accessible accessibilityRole="image" accessibilityLabel={brand.name}>
          {brand.logo}
        </View>
      ) : null}
      <SignInForm {...form} onModeChange={setMode} canSignUp={false} />
    </FormScreen>
  );
}

export function SignInForm({
  product,
  signIn,
  signUp,
  onSignedIn,
  onForgotPassword,
  onCodeNeeded,
  social,
  startIn = "signIn",
  onModeChange,
  canSignUp = true,
  onStart,
}: SignInFormProps) {
  const t = wordsFor(product);
  const [mode, setMode] = useState<Mode>(startIn);
  const { email, setEmail, emailProblem, setEmailProblem, validEmail } = useEmailField(product);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [working, setWorking] = useState<SocialProvider>();
  const [socialProblem, setSocialProblem] = useState<string>();
  const busy = working !== undefined || signIn.isPending || signUp.isPending;

  function switchTo(next: Mode) {
    setMode(next);
    onModeChange?.(next);
    setProblem(undefined);
    setEmailProblem(undefined);
    setSocialProblem(undefined);
  }

  async function continueWith(provider: SocialProvider) {
    if (busy || !social) return;
    setProblem(undefined);
    setEmailProblem(undefined);
    setSocialProblem(undefined);
    onStart?.(provider);
    setWorking(provider);
    const credential = await social.credential(provider).catch((error: unknown) => {
      setSocialProblem(nativeSignInProblem(product, error));
      return null;
    });
    if (!credential) {
      setWorking(undefined);
      return;
    }
    social.signIn.mutate(
      { provider, ...credential },
      {
        onSuccess: () => onSignedIn(),
        onError: (error) => {
          setWorking(undefined);
          setSocialProblem(product.failure(error).message);
        },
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
    if (mode === "signUp" && password.length < passwordLength.min) {
      setProblem(t("signIn.error.invalid_password"));
      return;
    }
    const credentials = { email: address, password };
    onStart?.("email");
    if (mode === "signUp") {
      signUp.mutate(credentials, { onSuccess: () => onSignedIn(), onError });
      return;
    }
    signIn.mutate(credentials, {
      onSuccess: (result) => {
        if ("account" in result) onSignedIn();
        else onCodeNeeded();
      },
      onError,
    });
  }

  const signingUp = mode === "signUp";
  const providers = socialProviders.filter((provider) => social?.providers.includes(provider));
  return (
    <>
      {providers.map((provider) => (
        <ProviderButton
          key={provider}
          provider={provider}
          label={t(socialLabels[provider])}
          onPress={() => void continueWith(provider)}
          disabled={busy}
          loading={working === provider}
        />
      ))}
      {socialProblem ? <Text variant="error">{socialProblem}</Text> : null}
      {providers.length > 0 ? (
        <View className="flex-row items-center gap-3">
          <View className="h-px flex-1 bg-border" />
          <Text variant="quiet">{t("signIn.or")}</Text>
          <View className="h-px flex-1 bg-border" />
        </View>
      ) : null}
      {signingUp ? <Text variant="quiet">{t("signUp.lead")}</Text> : null}
      <TextField
        label={t("signIn.email")}
        value={email}
        onChange={setEmail}
        placeholder={t("signIn.emailPlaceholder")}
        keyboard="accountEmail"
        error={emailProblem}
      />
      <TextField
        label={t("signIn.password")}
        value={password}
        onChange={setPassword}
        keyboard={signingUp ? "newPassword" : "password"}
        onSubmit={submit}
        error={problem}
      />
      {signingUp ? (
        <Text variant="quiet">{t("signUp.passwordHint")}</Text>
      ) : (
        <View className="-mt-3 -mr-3 items-end">
          <TextLink label={t("signIn.forgot")} onPress={() => onForgotPassword(email.trim())} />
        </View>
      )}
      <MainAction
        label={signingUp ? t("signUp.submit") : t("signIn.submit")}
        onPress={submit}
        disabled={busy}
        loading={signIn.isPending || signUp.isPending}
      />
      {signingUp || canSignUp ? (
        <SecondaryAction
          label={signingUp ? t("signUp.toSignIn") : t("signIn.toSignUp")}
          onPress={() => switchTo(signingUp ? "signIn" : "signUp")}
          disabled={busy}
        />
      ) : null}
    </>
  );
}

export interface ForgotPasswordScreenProps {
  product: AccountScreenProduct;
  requestPasswordReset: AccountMutation<RequestPasswordReset>;
  email?: string;
}

export function ForgotPasswordScreen({
  product,
  requestPasswordReset,
  email: initialEmail,
}: ForgotPasswordScreenProps) {
  const t = wordsFor(product);
  const { email, setEmail, emailProblem, setEmailProblem, validEmail } = useEmailField(
    product,
    initialEmail,
  );
  const [problem, setProblem] = useState<string>();
  const [resetSentTo, setResetSentTo] = useState<string>();

  function submit() {
    if (requestPasswordReset.isPending) return;
    setProblem(undefined);
    setResetSentTo(undefined);
    const address = validEmail();
    if (address === undefined) return;
    requestPasswordReset.mutate(
      { email: address },
      {
        onSuccess: () => setResetSentTo(address),
        onError: (error) => {
          const failure = product.failure(error);
          const aboutEmail = emailErrorCodes.some((code) => code === failure.code);
          (aboutEmail ? setEmailProblem : setProblem)(failure.message);
        },
      },
    );
  }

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
      />
      {resetSentTo ? <Text>{t("forgot.sent", { email: resetSentTo })}</Text> : null}
      <Button
        label={t("forgot.submit")}
        onPress={submit}
        loading={requestPasswordReset.isPending}
      />
    </FormScreen>
  );
}

export interface TwoStepCodeScreenProps {
  product: AccountScreenProduct;
  verifyTwoFactor: AccountMutation<TwoFactorCode, Session>;
  onSignedIn: () => void;
}

export function TwoStepCodeScreen({
  product,
  verifyTwoFactor,
  onSignedIn,
}: TwoStepCodeScreenProps) {
  const t = wordsFor(product);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string>();

  function submit() {
    if (verifyTwoFactor.isPending) return;
    setProblem(undefined);
    verifyTwoFactor.mutate(
      { code },
      {
        onSuccess: () => onSignedIn(),
        onError: (error) => setProblem(product.failure(error).message),
      },
    );
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: t("twoStep.title") }} />
      <Text variant="quiet">{t("twoStep.codeLead")}</Text>
      <TextField
        label={t("twoStep.code")}
        value={code}
        onChange={setCode}
        keyboard="oneTimeCode"
        onSubmit={submit}
        error={problem}
      />
      <Button label={t("twoStep.continue")} onPress={submit} loading={verifyTwoFactor.isPending} />
    </FormScreen>
  );
}
