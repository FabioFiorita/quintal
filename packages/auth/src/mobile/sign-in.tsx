import {
  ActionScreen,
  CheckboxRow,
  MainAction,
  ProviderButton,
  Rise,
  SecondaryAction,
  Text,
  TextField,
  useShowProblems,
} from "@quintal/ui/mobile";
import { Stack } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, View, type TextInputInstance } from "react-native";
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

export type SignInStart = SocialProvider | "email";

export type { SocialCredential } from "../native-sign-in/native-sign-in.ts";

export interface SocialSignIn extends NativeSignIn {
  signIn: AccountMutation<IdTokenSignIn, Session>;
}

const socialLabels = {
  apple: "signIn.withApple",
  google: "signIn.withGoogle",
} as const satisfies Record<SocialProvider, string>;

interface EmailSignInProps {
  product: AccountScreenProduct;
  signIn: AccountMutation<Credentials, SignInResult>;
  onSignedIn: () => void;
  onForgotPassword: (email: string) => void;
  onCodeNeeded: () => void;
  social?: SocialSignIn;
  onStart?: (method: SignInStart) => void;
}

export interface SignInScreenProps extends EmailSignInProps {
  brand?: { name: string; logo: ReactNode };
}

export interface SignUpAgreement {
  readonly label: string;
  readonly problem: string;
  readonly policy: ReactNode;
}

export interface SignInFormProps extends EmailSignInProps {
  signUp: AccountMutation<Credentials, Session>;
  mode: SignInMode;
  onModeChange: (mode: SignInMode) => void;
  agreement?: SignUpAgreement;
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
  return (
    <ActionScreen>
      <Stack.Screen options={{ title: t("signIn.title") }} />
      {brand ? (
        <View accessible accessibilityRole="image" accessibilityLabel={brand.name}>
          {brand.logo}
        </View>
      ) : null}
      <EmailSignIn {...form} mode="signIn" />
    </ActionScreen>
  );
}

export function SignInForm(props: SignInFormProps) {
  return <EmailSignIn {...props} />;
}

function EmailSignIn({
  product,
  signIn,
  signUp,
  onSignedIn,
  onForgotPassword,
  onCodeNeeded,
  social,
  mode,
  onModeChange,
  onStart,
  agreement,
}: EmailSignInProps & { mode: SignInMode } & Partial<
    Pick<SignInFormProps, "signUp" | "onModeChange" | "agreement">
  >) {
  const t = wordsFor(product);
  const emailInput = useRef<TextInputInstance>(null);
  const passwordInput = useRef<TextInputInstance>(null);
  const { email, setEmail, emailProblem, setEmailProblem, validEmail } = useEmailField(product);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [working, setWorking] = useState<SocialProvider>();
  const [socialProblem, setSocialProblem] = useState<string>();
  const [emailFocused, setEmailFocused] = useState(false);
  const [emailTapped, setEmailTapped] = useState(false);
  const showProblems = useShowProblems();
  const [agreed, setAgreed] = useState(false);
  const [agreementProblem, setAgreementProblem] = useState<string>();
  const signingUp = signUp !== undefined && mode === "signUp";
  const busy = working !== undefined || signIn.isPending || signUp?.isPending === true;

  function switchTo(next: SignInMode) {
    onModeChange?.(next);
    setProblem(undefined);
    setEmailProblem(undefined);
    setSocialProblem(undefined);
    setAgreementProblem(undefined);
  }

  function needsAgreement() {
    if (!signingUp || !agreement || agreed) return false;
    setAgreementProblem(agreement.problem);
    AccessibilityInfo.announceForAccessibility(agreement.problem);
    void showProblems();
    return true;
  }

  async function continueWith(provider: SocialProvider) {
    if (busy || !social || needsAgreement()) return;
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

  function showProblem(message: string, aboutEmail = false) {
    (aboutEmail ? setEmailProblem : setProblem)(message);
    (aboutEmail ? emailInput : passwordInput).current?.focus();
  }

  function submit() {
    if (busy || needsAgreement()) return;
    setProblem(undefined);
    setSocialProblem(undefined);
    const address = validEmail();
    if (address === undefined) {
      emailInput.current?.focus();
      return;
    }
    const onError = (error: unknown) => {
      const failure = product.failure(error);
      showProblem(
        failure.message,
        emailErrorCodes.some((code) => code === failure.code),
      );
    };
    if (mode === "signUp" && password.length < passwordLength.min) {
      showProblem(t("signIn.error.invalid_password"));
      return;
    }
    const credentials = { email: address, password };
    onStart?.("email");
    if (mode === "signUp" && signUp) {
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

  const providers = socialProviders.filter((provider) => social?.providers.includes(provider));
  const steersToProviders = signingUp && providers.length > 0;
  const passwordWaits = steersToProviders && email.trim() === "" && !emailTapped;
  const passwordField = {
    label: t("signIn.password"),
    value: password,
    onChange: setPassword,
    onSubmit: submit,
    error: problem,
    ref: passwordInput,
  };
  const passwordPart = (
    <View className="gap-5">
      {signingUp ? (
        <TextField
          {...passwordField}
          keyboard="newPassword"
          keepRoom={steersToProviders && emailFocused}
        />
      ) : (
        <TextField
          {...passwordField}
          keyboard="password"
          forgotPassword={{
            label: t("signIn.forgot"),
            onPress: () => onForgotPassword(email.trim()),
          }}
        />
      )}
      {signingUp && !problem ? <Text variant="quiet">{t("signUp.passwordHint")}</Text> : null}
    </View>
  );
  return (
    <View className="gap-5">
      {signingUp && agreement ? (
        <View className="gap-2">
          <CheckboxRow
            label={agreement.label}
            checked={agreed}
            error={agreementProblem}
            onChange={(checked) => {
              setAgreed(checked);
              setAgreementProblem(undefined);
            }}
          />
          <View className="pl-9">{agreement.policy}</View>
        </View>
      ) : null}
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
      <TextField
        label={t("signIn.email")}
        value={email}
        onChange={setEmail}
        placeholder={t("signIn.emailPlaceholder")}
        keyboard="accountEmail"
        onSubmit={submit}
        ref={emailInput}
        next={passwordInput}
        error={emailProblem}
        onFocusChange={(focused) => {
          setEmailFocused(focused);
          if (focused) setEmailTapped(true);
        }}
      />
      {passwordWaits ? null : steersToProviders ? <Rise>{passwordPart}</Rise> : passwordPart}
      {passwordWaits ? null : (
        <MainAction
          label={signingUp ? t("signUp.submit") : t("signIn.submit")}
          onPress={submit}
          disabled={busy}
          loading={signIn.isPending || signUp?.isPending === true}
        />
      )}
      {signUp ? (
        <SecondaryAction
          label={signingUp ? t("signUp.toSignIn") : t("signIn.toSignUp")}
          onPress={() => switchTo(signingUp ? "signIn" : "signUp")}
          disabled={busy}
        />
      ) : null}
    </View>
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
    <ActionScreen>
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
      <MainAction
        label={t("forgot.submit")}
        onPress={submit}
        loading={requestPasswordReset.isPending}
      />
    </ActionScreen>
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
    <ActionScreen>
      <Stack.Screen options={{ title: t("twoStep.title") }} />
      <Text variant="quiet">{t("twoStep.codeLead")}</Text>
      <TextField
        label={t("twoStep.code")}
        value={code}
        onChange={setCode}
        keyboard="authenticatorOrBackupCode"
        onSubmit={submit}
        error={problem}
      />
      <MainAction
        label={t("twoStep.continue")}
        onPress={submit}
        loading={verifyTwoFactor.isPending}
      />
    </ActionScreen>
  );
}
