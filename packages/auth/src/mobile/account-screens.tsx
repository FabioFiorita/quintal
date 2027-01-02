import type { AppVersionGate } from "@quintal/api/client";
import { LoadingWhile } from "@quintal/ui/mobile";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactNode } from "react";
import type { AccountHooks } from "../client/account-hooks.ts";
import type { AccountMutation } from "../client/account-mutation.ts";
import type { NativeSignIn } from "../native-sign-in/native-sign-in.ts";
import type { DeleteChoices } from "./account-exit.tsx";
import { ChangePasswordScreen } from "./change-password.tsx";
import { DevicesScreen } from "./devices.tsx";
import { useAccountLanguage } from "./language.ts";
import { NameForm, NameScreen } from "./name.tsx";
import type { HelpLinks, SettingsApp } from "./settings-app.ts";
import {
  HelpScreen,
  SettingsScreen,
  SettingsTwoStepScreen,
  SignInSecurityScreen,
  type SettingsScreenProps,
} from "./settings.tsx";
import {
  ForgotPasswordScreen,
  SignInForm,
  SignInScreen,
  TwoStepCodeScreen,
  type SignInFormProps,
  type SignUpAgreement,
} from "./sign-in.tsx";
import { phoneStore } from "./store";
import type { StoreLinks } from "./store.types.ts";
import { UpdateRequiredScreen } from "./update-required.tsx";
import { VerifyEmailScreen } from "./verify-email.tsx";

export interface AccountScreensOptions extends StoreLinks, Pick<HelpLinks, "supportEmail"> {
  account: AccountHooks;
  useAccountApp: () => AccountApp;
  useAccountReady: () => boolean;
  useDeleteChoices: () => DeleteChoices;
  useSignOut?: () => AccountMutation<void>;
}

export interface AccountApp extends Pick<HelpLinks, "privacy" | "terms" | "systemSettings"> {
  nativeSignIn: NativeSignIn;
  onSignedIn: () => void;
  onSignInFailed: SignInFormProps["onFailed"];
  agreement?: SignUpAgreement;
  nameDetail?: string;
  signOutDetail?: () => string;
}

type CreateAccountProps = Pick<SignInFormProps, "mode" | "onModeChange" | "onStart">;

export function accountScreens({
  account,
  appStoreUrl,
  playStoreUrl,
  supportEmail,
  useAccountApp,
  useAccountReady,
  useDeleteChoices,
  useSignOut = account.useSignOut,
}: AccountScreensOptions) {
  const store = phoneStore({ appStoreUrl, playStoreUrl });

  function useSignInForm() {
    const { nativeSignIn, onSignedIn, onSignInFailed } = useAccountApp();
    const router = useRouter();
    const signInWithIdToken = account.useSignInWithIdToken();
    return {
      signIn: account.useSignIn(),
      onSignedIn,
      onFailed: onSignInFailed,
      onForgotPassword: (email: string) =>
        router.navigate({ pathname: "/forgot-password", params: { email } }),
      onCodeNeeded: () => router.navigate("/two-step-code"),
      social:
        nativeSignIn.providers.length > 0
          ? { ...nativeSignIn, signIn: signInWithIdToken }
          : undefined,
    };
  }

  function useAccountExitOptions() {
    return {
      session: account.useSession().data,
      signOut: useSignOut(),
      signOutDetail: useAccountApp().signOutDetail,
      deleteAccount: account.useDeleteAccount(),
      ...useDeleteChoices(),
    };
  }

  function useSettingsApp(): SettingsApp {
    const { nativeSignIn, nameDetail, privacy, terms, systemSettings } = useAccountApp();
    return {
      ...useAccountExitOptions(),
      signInMethods: {
        methods: account.useSignInMethods().data,
        nativeSignIn,
        add: account.useAddSignInMethod(),
        addPassword: account.useRequestPasswordReset(),
      },
      changeName: account.useChangeName(),
      changePassword: account.useChangePassword(),
      twoStep: {
        setUpTwoFactor: account.useSetUpTwoFactor(),
        confirmTwoFactor: account.useConfirmTwoFactor(),
        turnOffTwoFactor: account.useTurnOffTwoFactor(),
      },
      devices: {
        list: account.useSignedInDevices(),
        signOutOne: account.useSignOutDevice(),
        signOutOthers: account.useSignOutOtherDevices(),
      },
      nameDetail,
      help: { store, supportEmail, privacy, terms, systemSettings },
    };
  }

  function UntilSignedIn({ children }: { children: ReactNode }) {
    const { t } = useAccountLanguage();
    return (
      <LoadingWhile waiting={account.useSession().data != null} label={t("app.title")}>
        {children}
      </LoadingWhile>
    );
  }

  function SignInFields() {
    return <SignInScreen {...useSignInForm()} />;
  }

  function TwoStepCodeFields() {
    return (
      <TwoStepCodeScreen
        verifyTwoFactor={account.useVerifyTwoFactor()}
        onSignedIn={useAccountApp().onSignedIn}
      />
    );
  }

  function SignInView() {
    return (
      <UntilSignedIn>
        <SignInFields />
      </UntilSignedIn>
    );
  }

  function TwoStepCodeView() {
    return (
      <UntilSignedIn>
        <TwoStepCodeFields />
      </UntilSignedIn>
    );
  }

  function CreateAccountFields(props: CreateAccountProps) {
    return (
      <SignInForm
        {...useSignInForm()}
        signUp={account.useSignUp()}
        agreement={useAccountApp().agreement}
        {...props}
      />
    );
  }

  function CreateAccountView(props: CreateAccountProps) {
    const { t } = useAccountLanguage();
    const confirmed = account.useSession().data?.account.emailVerified === true;
    const ready = useAccountReady();
    return (
      <LoadingWhile waiting={confirmed && !ready} label={t("app.title")}>
        <CreateAccountFields {...props} />
      </LoadingWhile>
    );
  }

  function ForgotPasswordView() {
    const { email } = useLocalSearchParams<{ email?: string }>();
    return (
      <ForgotPasswordScreen
        requestPasswordReset={account.useRequestPasswordReset()}
        email={email}
      />
    );
  }

  function VerifyEmailView({ progress }: { progress?: ReactNode }) {
    return (
      <VerifyEmailScreen
        progress={progress}
        session={account.useSession()}
        resendVerification={account.useResendVerification()}
        signOut={useSignOut()}
      />
    );
  }

  function UpdateRequiredView({ gate }: { gate?: AppVersionGate }) {
    const exit = useAccountExitOptions();
    if (store === undefined) return null;
    return <UpdateRequiredScreen gate={gate} store={store} {...exit} />;
  }

  function NameView(props: { submit: string; onSaved: () => void }) {
    return (
      <NameForm
        session={account.useSession().data}
        changeName={account.useChangeName()}
        detail={useAccountApp().nameDetail}
        {...props}
      />
    );
  }

  function SettingsView(props: Omit<SettingsScreenProps, "app">) {
    return <SettingsScreen app={useSettingsApp()} {...props} />;
  }

  function SecurityView() {
    return <SignInSecurityScreen app={useSettingsApp()} />;
  }

  function NameScreenView() {
    return <NameScreen app={useSettingsApp()} />;
  }

  function TwoStepView() {
    return <SettingsTwoStepScreen app={useSettingsApp()} />;
  }

  function PasswordView() {
    return <ChangePasswordScreen app={useSettingsApp()} />;
  }

  function DevicesView() {
    return <DevicesScreen app={useSettingsApp()} />;
  }

  function HelpView() {
    return <HelpScreen app={useSettingsApp()} />;
  }

  return {
    SignInScreen: SignInView,
    TwoStepCodeScreen: TwoStepCodeView,
    CreateAccountForm: CreateAccountView,
    ForgotPasswordScreen: ForgotPasswordView,
    VerifyEmailScreen: VerifyEmailView,
    UpdateRequiredScreen: UpdateRequiredView,
    NameForm: NameView,
    SettingsScreen: SettingsView,
    SecurityScreen: SecurityView,
    NameScreen: NameScreenView,
    TwoStepScreen: TwoStepView,
    PasswordScreen: PasswordView,
    DevicesScreen: DevicesView,
    HelpScreen: HelpView,
  };
}
