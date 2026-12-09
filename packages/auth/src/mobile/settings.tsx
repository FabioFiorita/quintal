import { ActionRow, Button, FormScreen, LinkRow, Rows, Text } from "@quintal/ui/mobile";
import { Stack, useRouter } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { Alert, View } from "react-native";
import { wordsFor } from "../client/screen-product.ts";
import { useAccountExit } from "./account-exit.tsx";
import { settingsRoutes, type SettingsApp } from "./settings-app.ts";
import { SignInMethodsSection } from "./sign-in-methods.tsx";
import { NameScreen } from "./name.tsx";
import { TwoStepScreen } from "./two-step.tsx";
import type { AccountScreenProduct } from "./wording.ts";

export interface SettingsScreenProps {
  app: SettingsApp;
  subscription: ReactNode;
  sections: ReactNode;
  preferences: ReactNode;
  developer?: ReactNode;
}

export function SettingsScreen({
  app,
  subscription,
  sections,
  preferences,
  developer,
}: SettingsScreenProps) {
  const t = wordsFor(app.product);
  const router = useRouter();
  const email = app.session?.account.email ?? "";
  const name = app.session?.account.name ?? "";
  const exit = useAccountExit({
    product: app.product,
    email,
    signOut: app.signOut,
    deleteAccount: app.deleteAccount,
  });
  return (
    <FormScreen>
      <Rows>
        <LinkRow
          label={name || email}
          detail={name ? email : null}
          onPress={() => router.navigate(settingsRoutes.security)}
        />
      </Rows>
      {subscription}
      {sections}
      <Rows title={t("settings.preferences")}>{preferences}</Rows>
      <Rows>
        <LinkRow label={t("settings.help")} onPress={() => router.navigate(settingsRoutes.help)} />
      </Rows>
      <View className="gap-2">
        <Button
          kind="secondary"
          label={t("account.signOut")}
          onPress={exit.confirmSignOut}
          loading={app.signOut.isPending}
        />
        {exit.problem ? <Text variant="error">{exit.problem}</Text> : null}
      </View>
      {developer}
    </FormScreen>
  );
}

export function SignInSecurityScreen({ app }: { app: SettingsApp }) {
  const t = wordsFor(app.product);
  const router = useRouter();
  const email = app.session?.account.email ?? "";
  const name = app.session?.account.name ?? "";
  const exit = useAccountExit({
    product: app.product,
    email,
    signOut: app.signOut,
    deleteAccount: app.deleteAccount,
    deleteNotice: app.deleteNotice,
    deleteAlternative: app.deleteAlternative,
  });

  function confirmSignOutEverywhere() {
    Alert.alert(t("signOutEverywhere.confirm"), t("signOutEverywhere.detail", { email }), [
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("signOutEverywhere.action"),
        style: "destructive",
        onPress: () => {
          exit.clearProblem();
          app.signOutEverywhere.mutate(undefined, { onError: exit.onError });
        },
      },
    ]);
  }

  if (exit.finalStep) return exit.finalStep;
  return (
    <FormScreen>
      <Rows>
        <LinkRow
          label={t("displayName.title")}
          value={name || undefined}
          accessibilityLabel={name ? undefined : t("displayName.add")}
          onPress={() => router.navigate(settingsRoutes.name)}
        />
      </Rows>
      <SignInMethodsSection product={app.product} email={email} signInMethods={app.signInMethods} />
      <Rows>
        <LinkRow
          label={t("twoStep.title")}
          value={
            app.session?.account.twoFactorEnabled ? t("twoStep.statusOn") : t("twoStep.statusOff")
          }
          onPress={() => router.navigate(settingsRoutes.twoStep)}
        />
      </Rows>
      <Rows>
        <ActionRow
          label={t("signOutEverywhere.action")}
          onPress={confirmSignOutEverywhere}
          disabled={app.signOutEverywhere.isPending || app.deleteAccount.isPending}
        />
      </Rows>
      <View className="gap-2">
        <Button
          kind="danger"
          label={t("deleteAccount.action")}
          onPress={exit.confirmDelete}
          loading={app.deleteAccount.isPending}
        />
        {exit.problem ? <Text variant="error">{exit.problem}</Text> : null}
      </View>
    </FormScreen>
  );
}

export function SettingsTwoStepScreen({ app }: { app: SettingsApp }) {
  const router = useRouter();
  const methods = app.signInMethods.methods;
  return (
    <TwoStepScreen
      product={app.product}
      session={app.session}
      {...app.twoStep}
      password={{
        has: methods === undefined ? undefined : methods.includes("password"),
        addPassword: app.signInMethods.addPassword,
      }}
      onDone={() => router.back()}
    />
  );
}

export function HelpScreen({ app }: { app: SettingsApp }) {
  const t = wordsFor(app.product);
  const { help } = app;
  return (
    <FormScreen>
      <Rows>
        <LinkRow label={t("help.support")} onPress={help.support} />
        <LinkRow label={t("help.rate")} onPress={help.rate} />
        <LinkRow label={t("help.share")} onPress={help.share} />
      </Rows>
      <Rows>
        <LinkRow label={t("help.privacy")} onPress={help.privacy} />
        <LinkRow label={t("help.terms")} onPress={help.terms} />
        {help.systemSettings ? (
          <LinkRow label={t("help.systemSettings")} onPress={help.systemSettings} />
        ) : null}
      </Rows>
    </FormScreen>
  );
}

type StackOptions = Exclude<
  ComponentProps<typeof Stack.Screen>["options"],
  ((...args: never[]) => unknown) | undefined
>;

export interface SettingsStackScreen {
  name: string;
  title: string;
  onFocus?: () => void;
}

export function SettingsStack({
  product,
  screenOptions,
  sheet,
  onFocus,
  screens,
}: {
  product: AccountScreenProduct;
  screenOptions: StackOptions;
  sheet: (title: string) => StackOptions;
  onFocus?: () => void;
  screens: readonly SettingsStackScreen[];
}) {
  const t = wordsFor(product);
  const first = { ...sheet(t("settings.title")), presentation: "card" as const };
  const pushed = (title: string) => ({ ...first, title, headerLeft: undefined });
  const all: SettingsStackScreen[] = [
    { name: "security", title: t("settings.signInSecurity") },
    { name: "name", title: t("displayName.title") },
    { name: "two-step", title: t("twoStep.title") },
    { name: "help", title: t("settings.help") },
    ...screens,
  ];
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={first} listeners={{ focus: () => onFocus?.() }} />
      {all.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          options={pushed(screen.title)}
          listeners={screen.onFocus ? { focus: screen.onFocus } : undefined}
        />
      ))}
    </Stack>
  );
}

export function settingsViews(useSettingsApp: () => SettingsApp) {
  function SecurityView() {
    return <SignInSecurityScreen app={useSettingsApp()} />;
  }
  function NameView() {
    return <NameScreen app={useSettingsApp()} />;
  }
  function TwoStepView() {
    return <SettingsTwoStepScreen app={useSettingsApp()} />;
  }
  function HelpView() {
    return <HelpScreen app={useSettingsApp()} />;
  }
  return { SecurityView, NameView, TwoStepView, HelpView };
}
