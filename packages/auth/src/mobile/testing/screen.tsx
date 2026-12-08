import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Text } from "react-native";
import type { AccountOperation } from "../../client/account.ts";
import { localAccount, type LocalAccountOptions } from "../../client/adapters/local.ts";
import {
  addSignInMethodMutationOptions,
  confirmTwoFactorMutationOptions,
  deleteAccountMutationOptions,
  requestPasswordResetMutationOptions,
  resendVerificationMutationOptions,
  sessionQueryOptions,
  setUpTwoFactorMutationOptions,
  signInMethodsQueryOptions,
  signInMutationOptions,
  signInWithIdTokenMutationOptions,
  signOutEverywhereMutationOptions,
  signOutMutationOptions,
  signUpMutationOptions,
  turnOffTwoFactorMutationOptions,
  verifyTwoFactorMutationOptions,
} from "../../client/index.ts";
import { AccountScreen, type AccountScreenProps } from "../account.tsx";
import { createLocalNativeSignIn } from "../../native-sign-in/local.ts";
import type { NativeSignIn } from "../../native-sign-in/native-sign-in.ts";
import { FormScreen } from "@quintal/ui/mobile";
import {
  ForgotPasswordScreen,
  SignInForm,
  SignInScreen,
  TwoStepCodeScreen,
  type SignInStart,
  type SignInMode,
  type SignInScreenProps,
  type SocialSignIn,
} from "../sign-in.tsx";
import { TwoStepScreen } from "../two-step.tsx";
import { VerifyEmailScreen } from "../verify-email.tsx";
import {
  exampleAccount,
  exampleProduct,
  type ExampleLocale,
} from "../../testing/example-product.ts";
import type { AccountScreenKey } from "../wording.ts";

const scope = { prefix: "example" };

type LocalClient = ReturnType<typeof localAccount>["methods"];

type SocialProviders = Omit<SocialSignIn, "signIn">;

export type SignedOutStep =
  | { screen: "forgot-password"; email: string }
  | { screen: "two-step-code" };

function ExampleSignIn({
  client,
  locale,
  onSignedIn,
  onStep,
  brand,
  social,
  startIn,
  onStart,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  onSignedIn: () => void;
  onStep: (step: SignedOutStep) => void;
  brand?: SignInScreenProps["brand"];
  social?: SocialProviders;
  startIn?: SignInMode;
  onStart: (method: SignInStart) => void;
}) {
  const socialSignIn = useMutation(signInWithIdTokenMutationOptions(client, scope));
  const form = {
    product: exampleProduct<AccountScreenKey>(locale),
    signIn: useMutation(signInMutationOptions(client, scope)),
    signUp: useMutation(signUpMutationOptions(client, scope)),
    onSignedIn,
    onForgotPassword: (email: string) => onStep({ screen: "forgot-password", email }),
    onCodeNeeded: () => onStep({ screen: "two-step-code" }),
    social: social && { ...social, signIn: socialSignIn },
    onStart,
  };
  if (startIn) {
    return (
      <FormScreen>
        <SignInForm {...form} startIn={startIn} />
      </FormScreen>
    );
  }
  return <SignInScreen {...form} brand={brand} />;
}

function ExampleForgotPassword({
  client,
  locale,
  email,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  email?: string;
}) {
  return (
    <ForgotPasswordScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      requestPasswordReset={useMutation(requestPasswordResetMutationOptions(client))}
      email={email}
    />
  );
}

function ExampleTwoStepCode({
  client,
  locale,
  onSignedIn,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  onSignedIn: () => void;
}) {
  return (
    <TwoStepCodeScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      verifyTwoFactor={useMutation(verifyTwoFactorMutationOptions(client, scope))}
      onSignedIn={onSignedIn}
    />
  );
}

function ExampleTwoStep({
  client,
  locale,
  onDone,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  onDone: () => void;
}) {
  return (
    <TwoStepScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      session={useQuery(sessionQueryOptions(client, scope)).data}
      setUpTwoFactor={useMutation(setUpTwoFactorMutationOptions(client))}
      confirmTwoFactor={useMutation(confirmTwoFactorMutationOptions(client, scope))}
      turnOffTwoFactor={useMutation(turnOffTwoFactorMutationOptions(client, scope))}
      onDone={onDone}
    />
  );
}

function ExampleAccount({
  client,
  locale,
  onTwoStep,
  nativeSignIn,
  ...slots
}: {
  client: LocalClient;
  locale: ExampleLocale;
  onTwoStep: () => void;
  nativeSignIn: NativeSignIn;
} & Pick<
  AccountScreenProps,
  "profile" | "settings" | "help" | "deleteNotice" | "deleteAlternative"
>) {
  const signInMethods = {
    methods: useQuery(signInMethodsQueryOptions(client, scope)).data,
    nativeSignIn,
    add: useMutation(addSignInMethodMutationOptions(client, scope)),
    addPassword: useMutation(requestPasswordResetMutationOptions(client)),
  };
  return (
    <AccountScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      session={useQuery(sessionQueryOptions(client, scope)).data}
      signOut={useMutation(signOutMutationOptions(client, scope))}
      signOutEverywhere={useMutation(signOutEverywhereMutationOptions(client, scope))}
      deleteAccount={useMutation(deleteAccountMutationOptions(client, scope))}
      openTwoStep={onTwoStep}
      signInMethods={signInMethods}
      {...slots}
    />
  );
}

function ExampleVerifyEmail({ client, locale }: { client: LocalClient; locale: ExampleLocale }) {
  const session = useQuery(sessionQueryOptions(client, scope));
  const resendVerification = useMutation(resendVerificationMutationOptions(client));
  const signOut = useMutation(signOutMutationOptions(client, scope));
  if (session.data === null) return <Text>Signed out</Text>;
  if (session.data?.account.emailVerified) return <Text>Signed in</Text>;
  return (
    <VerifyEmailScreen
      product={exampleProduct<AccountScreenKey>(locale)}
      session={session}
      resendVerification={resendVerification}
      signOut={signOut}
    />
  );
}

interface ShowOptions extends Omit<LocalAccountOptions, "signedIn"> {
  locale?: ExampleLocale;
  before?: (client: LocalClient) => Promise<void>;
}

export function useAccountTestScreen() {
  const { render } = useScreenRoot();

  async function start({ locale, before, ...options }: ShowOptions, signedOut: boolean) {
    const failures = new Map<AccountOperation, Error>();
    const account = localAccount({ ...options, signedIn: true }, exampleAccount, async (op) => {
      const failure = failures.get(op);
      failures.delete(op);
      if (failure) throw failure;
    });
    const failNext = (operation: AccountOperation, error: Error) => failures.set(operation, error);
    await before?.(account.methods);
    if (signedOut) await account.methods.signOut();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const show = (screen: ReactNode) =>
      render(<QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>);
    return { account, client: account.methods, locale: locale ?? "en", show, failNext };
  }

  async function showSignIn(
    options: ShowOptions & {
      brand?: SignInScreenProps["brand"];
      social?: SocialProviders;
      startIn?: SignInMode;
    } = {},
  ) {
    const { brand, social, startIn, ...rest } = options;
    const { client, locale, show } = await start(rest, true);
    const signedIn: string[] = [];
    const steps: SignedOutStep[] = [];
    const started: SignInStart[] = [];
    show(
      <ExampleSignIn
        client={client}
        locale={locale}
        onSignedIn={() => signedIn.push("signed_in")}
        onStep={(step) => steps.push(step)}
        brand={brand}
        social={social}
        startIn={startIn}
        onStart={(method) => started.push(method)}
      />,
    );
    const showNextStep = () => {
      const step = steps.at(-1);
      if (step?.screen === "forgot-password") {
        show(<ExampleForgotPassword client={client} locale={locale} email={step.email} />);
      } else if (step?.screen === "two-step-code") {
        show(
          <ExampleTwoStepCode
            client={client}
            locale={locale}
            onSignedIn={() => signedIn.push("signed_in")}
          />,
        );
      }
    };
    return { client, signedIn, steps, started, showNextStep };
  }

  async function showForgotPassword(options: ShowOptions & { email?: string } = {}) {
    const { email, ...rest } = options;
    const { client, locale, show } = await start(rest, true);
    show(<ExampleForgotPassword client={client} locale={locale} email={email} />);
    return { client };
  }

  async function showTwoStep(options: ShowOptions = {}) {
    const { client, locale, show } = await start(options, false);
    const done: string[] = [];
    let opened = 0;
    const showAgain = () => {
      opened += 1;
      show(
        <ExampleTwoStep
          key={opened}
          client={client}
          locale={locale}
          onDone={() => done.push("done")}
        />,
      );
    };
    showAgain();
    return { client, done, showAgain };
  }

  async function showAccount(
    options: ShowOptions &
      Pick<
        AccountScreenProps,
        "profile" | "settings" | "help" | "deleteNotice" | "deleteAlternative"
      > & { nativeSignIn?: NativeSignIn } = {},
  ) {
    const {
      profile,
      settings,
      help,
      deleteNotice,
      deleteAlternative,
      nativeSignIn = createLocalNativeSignIn().nativeSignIn,
      ...rest
    } = options;
    const { account, client, locale, show } = await start(rest, false);
    const twoStepOpened: string[] = [];
    show(
      <ExampleAccount
        client={client}
        locale={locale}
        onTwoStep={() => twoStepOpened.push("two-step")}
        nativeSignIn={nativeSignIn}
        profile={profile}
        settings={settings}
        help={help}
        deleteNotice={deleteNotice}
        deleteAlternative={deleteAlternative}
      />,
    );
    return { account, client, twoStepOpened };
  }

  async function showVerifyEmail(options: ShowOptions = {}) {
    const { account, client, locale, show, failNext } = await start(options, false);
    show(<ExampleVerifyEmail client={client} locale={locale} />);
    return { account, client, failNext };
  }

  return { showSignIn, showForgotPassword, showAccount, showTwoStep, showVerifyEmail };
}
