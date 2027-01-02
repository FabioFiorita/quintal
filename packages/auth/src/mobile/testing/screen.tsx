import type { AppVersionGate } from "@quintal/api/client";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { ActionScreen } from "@quintal/ui/mobile";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Text } from "react-native";
import { accountHooks } from "../../client/account-hooks.ts";
import { createLocalNativeSignIn } from "../../native-sign-in/local.ts";
import type { SandboxPerson } from "../../sandbox/client.ts";
import { exampleWording, type ExampleLocale } from "../../testing/example-product.ts";
import { exampleSandbox, type PrepareExample } from "../../testing/example-sandbox.ts";
import type { SignInFailed } from "../../contracts/schemas.ts";
import type { DeleteChoices } from "../account-exit.tsx";
import { accountScreens, type AccountApp } from "../account-screens.tsx";
import type { SignInMode, SignInStart } from "../sign-in.tsx";

interface ShowOptions
  extends
    SandboxPerson,
    DeleteChoices,
    Partial<Pick<AccountApp, "nativeSignIn" | "agreement" | "nameDetail" | "systemSettings">> {
  locale?: ExampleLocale;
  signedOut?: boolean;
  before?: PrepareExample;
}

const settingsScreens = {
  security: "SecurityScreen",
  name: "NameScreen",
  "two-step": "TwoStepScreen",
  password: "PasswordScreen",
  devices: "DevicesScreen",
  help: "HelpScreen",
} as const;

export function useAccountTestScreen() {
  const { render } = useScreenRoot(exampleWording);

  async function start({
    locale = "en",
    signedOut = false,
    before,
    nativeSignIn,
    agreement,
    nameDetail,
    systemSettings,
    deleteNotice,
    deleteAlternative,
    ...options
  }: ShowOptions) {
    const account = await exampleSandbox({ ...options, host: location.origin });
    const { client } = account;
    await before?.(client, account);
    if (signedOut) await client.signOut();
    const phoneSignIn =
      nativeSignIn ?? createLocalNativeSignIn({ sign: account.idToken }).nativeSignIn;
    const signedIn: string[] = [];
    const failed: SignInFailed[] = [];
    const opened: string[] = [];
    const hooks = accountHooks(() => client, "example");
    const screens = accountScreens({
      account: hooks,
      appStoreUrl: "https://apps.apple.com/app/example",
      playStoreUrl: "https://play.google.com/store/apps/details?id=com.example",
      supportEmail: "help@example.com",
      useAccountApp: () => ({
        nativeSignIn: phoneSignIn,
        onSignedIn: () => signedIn.push("signed_in"),
        onSignInFailed: (failure) => failed.push(failure),
        privacy: () => opened.push("privacy"),
        terms: () => opened.push("terms"),
        agreement,
        nameDetail,
        systemSettings,
      }),
      useAccountReady: () => true,
      useDeleteChoices: () => ({ deleteNotice, deleteAlternative }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    if (!signedOut) await queryClient.query(hooks.sessionQueryOptions(client));
    const show = (screen: ReactNode) =>
      render(<QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>, locale);
    return { account, client, hooks, screens, show, signedIn, failed, opened };
  }

  async function showSignIn({
    startIn,
    nativeSignIn = createLocalNativeSignIn({ providers: [] }).nativeSignIn,
    ...options
  }: ShowOptions & { startIn?: SignInMode } = {}) {
    const { account, client, screens, show, signedIn, failed } = await start({
      ...options,
      nativeSignIn,
      signedOut: true,
    });
    const started: SignInStart[] = [];
    function CreateAccount({ first }: { first: SignInMode }) {
      const [mode, setMode] = useState(first);
      return (
        <ActionScreen>
          <screens.CreateAccountForm
            mode={mode}
            onModeChange={setMode}
            onStart={(method) => started.push(method)}
          />
        </ActionScreen>
      );
    }
    show(startIn ? <CreateAccount first={startIn} /> : <screens.SignInScreen />);
    return {
      account,
      client,
      signedIn,
      failed,
      started,
      showForgotPassword: () => show(<screens.ForgotPasswordScreen />),
      showTwoStepCode: () => show(<screens.TwoStepCodeScreen />),
    };
  }

  async function showSettings(
    view: "settings" | keyof typeof settingsScreens,
    options: ShowOptions = {},
  ) {
    const { account, client, screens, show, opened } = await start(options);
    let shown = 0;
    const showAgain = (next = view) => {
      shown += 1;
      if (next === "settings") {
        show(
          <screens.SettingsScreen
            key={shown}
            subscription={null}
            sections={null}
            preferences={null}
          />,
        );
        return;
      }
      const Shown = screens[settingsScreens[next]];
      show(<Shown key={shown} />);
    };
    showAgain();
    return { account, client, opened, showAgain };
  }

  async function showVerifyEmail(options: ShowOptions = {}) {
    const { account, client, hooks, screens, show } = await start(options);
    function UntilConfirmed() {
      const session = hooks.useSession().data;
      if (session === null) return <Text>Signed out</Text>;
      if (session?.account.emailVerified) return <Text>Signed in</Text>;
      return <screens.VerifyEmailScreen />;
    }
    show(<UntilConfirmed />);
    return { account, client };
  }

  async function showUpdateRequired(
    gate: AppVersionGate,
    { beside, ...options }: ShowOptions & { beside?: ReactNode } = {},
  ) {
    const { client, screens, show } = await start(options);
    show(
      <>
        {beside}
        <screens.UpdateRequiredScreen gate={gate} />
      </>,
    );
    return { client };
  }

  return { showSignIn, showSettings, showVerifyEmail, showUpdateRequired };
}
