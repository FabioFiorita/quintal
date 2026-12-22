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
import { useRef, useState, type ReactNode, type RefObject } from "react";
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

function useAgreement(agreement: SignUpAgreement | undefined) {
  const [agreed, setAgreed] = useState(false);
  const [problem, setProblem] = useState<string>();
  const showProblems = useShowProblems();

  function isMissing() {
    if (!agreement || agreed) return false;
    setProblem(agreement.problem);
    AccessibilityInfo.announceForAccessibility(agreement.problem);
    void showProblems();
    return true;
  }

  function change(checked: boolean) {
    setAgreed(checked);
    setProblem(undefined);
  }

  return { agreed, problem, isMissing, change, clearProblem: () => setProblem(undefined) };
}

function Agreement({
  agreement,
  agreeing,
}: {
  agreement: SignUpAgreement;
  agreeing: ReturnType<typeof useAgreement>;
}) {
  return (
    <View className="gap-2">
      <CheckboxRow
        label={agreement.label}
        checked={agreeing.agreed}
        error={agreeing.problem}
        onChange={agreeing.change}
      />
      <View className="pl-9">{agreement.policy}</View>
    </View>
  );
}

function useProviderSignIn(
  product: AccountScreenProduct,
  social: SocialSignIn | undefined,
  onSignedIn: () => void,
) {
  const [working, setWorking] = useState<SocialProvider>();
  const [problem, setProblem] = useState<string>();

  function stop(message?: string) {
    setWorking(undefined);
    setProblem(message);
  }

  async function start(provider: SocialProvider) {
    if (!social) return;
    setWorking(provider);
    try {
      const credential = await social.credential(provider);
      if (!credential) {
        stop();
        return;
      }
      social.signIn.mutate(
        { provider, ...credential },
        {
          onSuccess: () => onSignedIn(),
          onError: (error) => stop(product.failure(error).message),
        },
      );
    } catch (error) {
      stop(nativeSignInProblem(product, error));
    }
  }

  return {
    providers: socialProviders.filter((provider) => social?.providers.includes(provider)),
    working,
    problem,
    start,
    clearProblem: () => setProblem(undefined),
  };
}

function ProviderButtons({
  product,
  withProvider: { providers, working, problem },
  disabled,
  onPress,
}: {
  product: AccountScreenProduct;
  withProvider: ReturnType<typeof useProviderSignIn>;
  disabled: boolean;
  onPress: (provider: SocialProvider) => void;
}) {
  const t = wordsFor(product);
  if (providers.length === 0) return null;
  return (
    <>
      {providers.map((provider) => (
        <ProviderButton
          key={provider}
          provider={provider}
          label={t(socialLabels[provider])}
          onPress={() => onPress(provider)}
          disabled={disabled}
          loading={working === provider}
        />
      ))}
      {problem ? <Text variant="error">{problem}</Text> : null}
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-border" />
        <Text variant="quiet">{t("signIn.or")}</Text>
        <View className="h-px flex-1 bg-border" />
      </View>
    </>
  );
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

function PasswordPart({
  product,
  problem,
  isNew,
  keepRoom,
  onForgot,
  ...input
}: {
  product: AccountScreenProduct;
  value: string;
  onChange: (password: string) => void;
  onSubmit: () => void;
  problem: string | undefined;
  ref: RefObject<TextInputInstance | null>;
  isNew: boolean;
  keepRoom: boolean;
  onForgot: () => void;
}) {
  const t = wordsFor(product);
  const field = { ...input, label: t("signIn.password"), error: problem };
  return (
    <View className="gap-5">
      {isNew ? (
        <TextField {...field} keyboard="newPassword" keepRoom={keepRoom} />
      ) : (
        <TextField
          {...field}
          keyboard="password"
          forgotPassword={{ label: t("signIn.forgot"), onPress: onForgot }}
        />
      )}
      {isNew && !problem ? <Text variant="quiet">{t("signUp.passwordHint")}</Text> : null}
    </View>
  );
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
  const [emailFocused, setEmailFocused] = useState(false);
  const [emailTapped, setEmailTapped] = useState(false);
  const signingUp = signUp !== undefined && mode === "signUp";
  const agreeing = useAgreement(signingUp ? agreement : undefined);
  const withProvider = useProviderSignIn(product, social, onSignedIn);
  const sending = signIn.isPending || signUp?.isPending === true;
  const busy = sending || withProvider.working !== undefined;

  function clearProblems() {
    setProblem(undefined);
    setEmailProblem(undefined);
    withProvider.clearProblem();
  }

  function switchTo(next: SignInMode) {
    onModeChange?.(next);
    clearProblems();
    agreeing.clearProblem();
  }

  function continueWith(provider: SocialProvider) {
    if (busy || agreeing.isMissing()) return;
    clearProblems();
    onStart?.(provider);
    void withProvider.start(provider);
  }

  function showProblem(message: string, aboutEmail = false) {
    (aboutEmail ? setEmailProblem : setProblem)(message);
    (aboutEmail ? emailInput : passwordInput).current?.focus();
  }

  function submit() {
    if (busy || agreeing.isMissing()) return;
    clearProblems();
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

  const steersToProviders = signingUp && withProvider.providers.length > 0;
  const passwordWaits = steersToProviders && email.trim() === "" && !emailTapped;
  const passwordPart = (
    <PasswordPart
      product={product}
      value={password}
      onChange={setPassword}
      onSubmit={submit}
      problem={problem}
      ref={passwordInput}
      isNew={signingUp}
      keepRoom={steersToProviders && emailFocused}
      onForgot={() => onForgotPassword(email.trim())}
    />
  );
  return (
    <View className="gap-5">
      {signingUp && agreement ? <Agreement agreement={agreement} agreeing={agreeing} /> : null}
      <ProviderButtons
        product={product}
        withProvider={withProvider}
        disabled={busy}
        onPress={continueWith}
      />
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
          loading={sending}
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
