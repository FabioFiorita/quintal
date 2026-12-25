import {
  Button,
  FormScreen,
  LinkRow,
  Rows,
  Text,
  useSheets,
  useStackOptions,
} from "@quintal/ui/mobile";
import { Stack, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Alert, Linking, Share, View } from "react-native";
import { useAccountExit } from "./account-exit.tsx";
import { settingsRoutes, type SettingsApp } from "./settings-app.ts";
import { SignInMethodsSection } from "./sign-in-methods.tsx";
import { TwoStepScreen } from "./two-step.tsx";
import { useAccountLanguage } from "./language.ts";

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
  const { t } = useAccountLanguage();
  const router = useRouter();
  const { email = "", name = "" } = app.session?.account ?? {};
  const exit = useAccountExit(app);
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
  const { t } = useAccountLanguage();
  const router = useRouter();
  const { email = "", name = "" } = app.session?.account ?? {};
  const exit = useAccountExit(app);

  const devices = app.devices.list.data;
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
      <SignInMethodsSection
        email={email}
        signInMethods={app.signInMethods}
        onChangePassword={() => router.navigate(settingsRoutes.password)}
      />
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
        <LinkRow
          label={t("devices.title")}
          value={devices ? String(devices.length) : undefined}
          onPress={() => router.navigate(settingsRoutes.devices)}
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
  const { t } = useAccountLanguage();
  const { appStoreUrl, supportEmail, privacy, terms, systemSettings } = app.help;
  return (
    <FormScreen>
      <Rows>
        <LinkRow
          label={t("help.support")}
          onPress={() =>
            void Linking.openURL(`mailto:${supportEmail}`).catch(() =>
              Alert.alert(t("account.noMailApp", { email: supportEmail })),
            )
          }
        />
        <LinkRow
          label={t("help.rate")}
          onPress={() => void Linking.openURL(`${appStoreUrl}?action=write-review`)}
        />
        <LinkRow
          label={t("help.share")}
          onPress={() =>
            void Share.share({ message: t("help.shareMessage", { url: appStoreUrl }) })
          }
        />
      </Rows>
      <Rows>
        <LinkRow label={t("help.privacy")} onPress={privacy} />
        <LinkRow label={t("help.terms")} onPress={terms} />
        {systemSettings ? (
          <LinkRow label={t("help.systemSettings")} onPress={systemSettings} />
        ) : null}
      </Rows>
    </FormScreen>
  );
}

export interface SettingsStackScreen {
  name: string;
  title: string;
  onFocus?: () => void;
}

export function SettingsStack({
  onFocus,
  screens,
}: {
  onFocus?: () => void;
  screens: readonly SettingsStackScreen[];
}) {
  const { t } = useAccountLanguage();
  const { sheet } = useSheets();
  const first = { ...sheet(t("settings.title")), presentation: "card" as const };
  const pushed = (title: string) => ({ ...first, title, headerLeft: undefined });
  const all: SettingsStackScreen[] = [
    { name: "security", title: t("settings.signInSecurity") },
    { name: "name", title: t("displayName.title") },
    { name: "two-step", title: t("twoStep.title") },
    { name: "password", title: t("changePassword.title") },
    { name: "devices", title: t("devices.title") },
    { name: "help", title: t("settings.help") },
    ...screens,
  ];
  return (
    <Stack screenOptions={useStackOptions()}>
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
