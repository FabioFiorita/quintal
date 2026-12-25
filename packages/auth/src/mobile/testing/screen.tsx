import type { AppVersionGate } from "@quintal/api/client";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Text } from "react-native";
import type { AccountOperation } from "../../client/account.ts";
import { localAccount, type LocalAccountOptions } from "../../client/adapters/local.ts";
import {
  addSignInMethodMutationOptions,
  changeNameMutationOptions,
  changePasswordMutationOptions,
  confirmTwoFactorMutationOptions,
  deleteAccountMutationOptions,
  requestPasswordResetMutationOptions,
  resendVerificationMutationOptions,
  sessionQueryOptions,
  setUpTwoFactorMutationOptions,
  signInMethodsQueryOptions,
  signInMutationOptions,
  signInWithIdTokenMutationOptions,
  signOutDeviceMutationOptions,
  signOutOtherDevicesMutationOptions,
  signedInDevicesQueryOptions,
  signOutMutationOptions,
  signUpMutationOptions,
  turnOffTwoFactorMutationOptions,
  verifyTwoFactorMutationOptions,
} from "../../client/index.ts";
import { ChangePasswordScreen } from "../change-password.tsx";
import { DevicesScreen } from "../devices.tsx";
import { NameScreen } from "../name.tsx";
import {
  HelpScreen,
  SettingsScreen,
  SettingsTwoStepScreen,
  SignInSecurityScreen,
  type SettingsScreenProps,
} from "../settings.tsx";
import type { HelpLinks, SettingsApp } from "../settings-app.ts";
import { createLocalNativeSignIn } from "../../native-sign-in/local.ts";
import type { NativeSignIn } from "../../native-sign-in/native-sign-in.ts";
import { ActionScreen } from "@quintal/ui/mobile";
import {
  ForgotPasswordScreen,
  SignInForm,
  SignInScreen,
  TwoStepCodeScreen,
  type SignInFormProps,
  type SignInStart,
  type SignInMode,
  type SignInScreenProps,
  type SocialSignIn,
} from "../sign-in.tsx";
import { UpdateRequiredScreen } from "../update-required.tsx";
import { VerifyEmailScreen } from "../verify-email.tsx";
import {
  exampleAccount,
  exampleProduct,
  type ExampleLocale,
} from "../../testing/example-product.ts";
import type { AccountScreenKey } from "../wording.ts";

const prefix = "example";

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
  agreement,
  onStart,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  onSignedIn: () => void;
  onStep: (step: SignedOutStep) => void;
  brand?: SignInScreenProps["brand"];
  social?: SocialProviders;
  startIn?: SignInMode;
  agreement?: SignInFormProps["agreement"];
  onStart: (method: SignInStart) => void;
}) {
  const socialSignIn = useMutation(signInWithIdTokenMutationOptions(client, prefix));
  const form = {
    product: exampleProduct<AccountScreenKey>(locale),
    signIn: useMutation(signInMutationOptions(client, prefix)),
    onSignedIn,
    onForgotPassword: (email: string) => onStep({ screen: "forgot-password", email }),
    onCodeNeeded: () => onStep({ screen: "two-step-code" }),
    social: social && { ...social, signIn: socialSignIn },
    onStart,
  };
  const signUp = useMutation(signUpMutationOptions(client, prefix));
  const [mode, setMode] = useState<SignInMode>(startIn ?? "signIn");
  if (startIn) {
    return (
      <ActionScreen>
        <SignInForm
          {...form}
          signUp={signUp}
          mode={mode}
          onModeChange={setMode}
          agreement={agreement}
        />
      </ActionScreen>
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
      verifyTwoFactor={useMutation(verifyTwoFactorMutationOptions(client, prefix))}
      onSignedIn={onSignedIn}
    />
  );
}

type SettingsExtras = Pick<SettingsApp, "deleteNotice" | "deleteAlternative" | "nameDetail">;

function useExampleSettingsApp(
  client: LocalClient,
  locale: ExampleLocale,
  nativeSignIn: NativeSignIn,
  help: HelpLinks,
  extras: SettingsExtras,
): SettingsApp {
  return {
    product: exampleProduct<AccountScreenKey>(locale),
    locale,
    session: useQuery(sessionQueryOptions(client, prefix)).data,
    signInMethods: {
      methods: useQuery(signInMethodsQueryOptions(client, prefix)).data,
      nativeSignIn,
      add: useMutation(addSignInMethodMutationOptions(client, prefix)),
      addPassword: useMutation(requestPasswordResetMutationOptions(client)),
    },
    changeName: useMutation(changeNameMutationOptions(client, prefix)),
    changePassword: useMutation(changePasswordMutationOptions(client)),
    twoStep: {
      setUpTwoFactor: useMutation(setUpTwoFactorMutationOptions(client)),
      confirmTwoFactor: useMutation(confirmTwoFactorMutationOptions(client, prefix)),
      turnOffTwoFactor: useMutation(turnOffTwoFactorMutationOptions(client, prefix)),
    },
    signOut: useMutation(signOutMutationOptions(client, prefix)),
    devices: {
      list: useQuery(signedInDevicesQueryOptions(client, prefix)),
      signOutOne: useMutation(signOutDeviceMutationOptions(client, prefix)),
      signOutOthers: useMutation(signOutOtherDevicesMutationOptions(client, prefix)),
    },
    deleteAccount: useMutation(deleteAccountMutationOptions(client, prefix)),
    help,
    ...extras,
  };
}

export type SettingsView =
  | "settings"
  | "security"
  | "name"
  | "two-step"
  | "password"
  | "help"
  | "devices";

function ExampleSettings({
  view,
  client,
  locale,
  nativeSignIn,
  help,
  extras,
  slots,
}: {
  view: SettingsView;
  client: LocalClient;
  locale: ExampleLocale;
  nativeSignIn: NativeSignIn;
  help: HelpLinks;
  extras: SettingsExtras;
  slots: Omit<SettingsScreenProps, "app">;
}) {
  const app = useExampleSettingsApp(client, locale, nativeSignIn, help, extras);
  if (view === "security") return <SignInSecurityScreen app={app} />;
  if (view === "name") return <NameScreen app={app} />;
  if (view === "two-step") return <SettingsTwoStepScreen app={app} />;
  if (view === "help") return <HelpScreen app={app} />;
  if (view === "devices") return <DevicesScreen app={app} />;
  if (view === "password") return <ChangePasswordScreen app={app} />;
  return <SettingsScreen app={app} {...slots} />;
}

function ExampleVerifyEmail({ client, locale }: { client: LocalClient; locale: ExampleLocale }) {
  const session = useQuery(sessionQueryOptions(client, prefix));
  const resendVerification = useMutation(resendVerificationMutationOptions(client));
  const signOut = useMutation(signOutMutationOptions(client, prefix));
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

function ExampleUpdateRequired({
  client,
  locale,
  gate,
}: {
  client: LocalClient;
  locale: ExampleLocale;
  gate: AppVersionGate;
}) {
  return (
    <UpdateRequiredScreen
      gate={gate}
      product={exampleProduct<AccountScreenKey>(locale)}
      session={useQuery(sessionQueryOptions(client, prefix)).data}
      signOut={useMutation(signOutMutationOptions(client, prefix))}
      deleteAccount={useMutation(deleteAccountMutationOptions(client, prefix))}
      appStoreUrl="https://apps.apple.com/app/example"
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
    const holds = new Map<AccountOperation, Promise<void>>();
    const account = localAccount({ ...options, signedIn: true }, exampleAccount, async (op) => {
      await holds.get(op);
      const failure = failures.get(op);
      failures.delete(op);
      if (failure) throw failure;
    });
    const failNext = (operation: AccountOperation, error: Error) => failures.set(operation, error);
    const holdNext = (operation: AccountOperation) => {
      const held = Promise.withResolvers<void>();
      holds.set(operation, held.promise);
      return () => {
        holds.delete(operation);
        held.resolve();
      };
    };
    await before?.(account.methods);
    if (signedOut) await account.methods.signOut();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const show = (screen: ReactNode) =>
      render(<QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>);
    return { account, client: account.methods, locale: locale ?? "en", show, failNext, holdNext };
  }

  async function showSignIn(
    options: ShowOptions & {
      brand?: SignInScreenProps["brand"];
      social?: SocialProviders;
      startIn?: SignInMode;
      agreement?: SignInFormProps["agreement"];
    } = {},
  ) {
    const { brand, social, startIn, agreement, ...rest } = options;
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
        agreement={agreement}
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

  async function showSettings(
    view: SettingsView,
    options: ShowOptions &
      SettingsExtras &
      Partial<Omit<SettingsScreenProps, "app">> & {
        nativeSignIn?: NativeSignIn;
        systemSettings?: boolean;
        failing?: AccountOperation;
      } = {},
  ) {
    const {
      deleteNotice,
      deleteAlternative,
      nameDetail,
      subscription = null,
      sections = null,
      preferences = null,
      developer,
      systemSettings = false,
      nativeSignIn = createLocalNativeSignIn().nativeSignIn,
      failing,
      ...rest
    } = options;
    const { account, client, locale, show, failNext, holdNext } = await start(rest, false);
    if (failing) failNext(failing, new TypeError("Failed to fetch"));
    const opened: string[] = [];
    const help: HelpLinks = {
      support: () => opened.push("support"),
      rate: () => opened.push("rate"),
      share: () => opened.push("share"),
      privacy: () => opened.push("privacy"),
      terms: () => opened.push("terms"),
      ...(systemSettings ? { systemSettings: () => opened.push("system settings") } : {}),
    };
    let shown = 0;
    const showAgain = (next: SettingsView = view) => {
      shown += 1;
      show(
        <ExampleSettings
          key={shown}
          view={next}
          client={client}
          locale={locale}
          nativeSignIn={nativeSignIn}
          help={help}
          extras={{ deleteNotice, deleteAlternative, nameDetail }}
          slots={{ subscription, sections, preferences, developer }}
        />,
      );
    };
    showAgain();
    return { account, client, opened, showAgain, holdNext };
  }

  async function showVerifyEmail(options: ShowOptions = {}) {
    const { account, client, locale, show, failNext } = await start(options, false);
    show(<ExampleVerifyEmail client={client} locale={locale} />);
    return { account, client, failNext };
  }

  async function showUpdateRequired(
    gate: AppVersionGate,
    {
      signedOut = false,
      beside,
      ...options
    }: ShowOptions & { signedOut?: boolean; beside?: ReactNode } = {},
  ) {
    const { client, locale, show } = await start(options, signedOut);
    show(
      <>
        {beside}
        <ExampleUpdateRequired client={client} locale={locale} gate={gate} />
      </>,
    );
    return { client };
  }

  return { showSignIn, showForgotPassword, showSettings, showVerifyEmail, showUpdateRequired };
}
