import "../ui/theme.css";
import { PorcelainClientProvider } from "@porcelain/client";
import { AccountClientProvider } from "@porcelain/client/account";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { WithSidebar } from "../features/home/with-sidebar.tsx";
import { useLive } from "../features/live.ts";
import { useAccountSession, useConnected, useLook, type Connection } from "../kept.ts";
import { LanguageProvider, useChosenLocale, useLanguage } from "../language.ts";
import { account, clientFor, queries } from "../machine.ts";
import {
  AppRoot,
  refetchWhenAppReturns,
  UnexpectedErrorScreen,
  useSheets,
  useStackOptions,
  useTheme,
  useWhenReady,
  useWideScreen,
} from "../ui/index.ts";

export const unstable_settings = { anchor: "index" };

void SplashScreen.preventAutoHideAsync();
refetchWhenAppReturns();

const nowhere: Connection = { address: "http://localhost", token: "" };

export default function RootLayout() {
  const connection = useConnected();
  const look = useLook();
  const locale = useChosenLocale();
  const ready = connection !== undefined && look !== undefined;
  useTheme(look?.theme);
  useWhenReady(ready ? "ready" : undefined, () => SplashScreen.hide());
  if (!ready) return null;
  return (
    <LanguageProvider locale={locale}>
      <QueryClientProvider client={queries}>
        <AppRoot>
          <AccountClientProvider value={account}>
            <PorcelainClientProvider value={clientFor(connection ?? nowhere)}>
              <Screens connected={connection !== null} />
            </PorcelainClientProvider>
          </AccountClientProvider>
        </AppRoot>
      </QueryClientProvider>
    </LanguageProvider>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const locale = useChosenLocale();
  useWhenReady(error, () => SplashScreen.hide());
  return (
    <LanguageProvider locale={locale}>
      <AppRoot>
        <UnexpectedErrorScreen error={error} retry={retry} errorDetail={({ message }) => message} />
      </AppRoot>
    </LanguageProvider>
  );
}

function Screens({ connected }: { connected: boolean }) {
  const { t } = useLanguage();
  const signedIn = useAccountSession() !== null;
  const wide = useWideScreen();
  const options = useStackOptions();
  const { screenLayout, sheet } = useSheets();
  const plain = { headerLargeTitleEnabled: false } as const;
  return (
    <>
      {connected ? <LiveUpdates /> : null}
      <WithSidebar shown={connected}>
        <Stack
          screenLayout={screenLayout}
          screenOptions={{ ...options, animation: wide ? "none" : "default" }}
        >
          <Stack.Screen
            name="index"
            options={
              connected
                ? { title: t("sidebar.title"), headerShown: !wide }
                : { ...plain, title: "" }
            }
          />
          <Stack.Protected guard={connected}>
            <Stack.Screen
              name="topics/[topicId]/index"
              options={{
                ...plain,
                title: "",
                headerBackVisible: !wide,
              }}
            />
            <Stack.Screen
              name="topics/[topicId]/proof"
              options={{ ...plain, title: t("proof.title") }}
            />
            <Stack.Screen
              name="topics/[topicId]/comment"
              options={({ route }) => ({
                ...sheet(t("draft" in (route.params ?? {}) ? "claim.comment" : "comment.all")),
                animation: "default",
              })}
            />
            <Stack.Screen
              name="projects/[projectId]/samples"
              options={{ ...plain, title: t("samples.title"), headerBackVisible: !wide }}
            />
            <Stack.Screen name="projects/[projectId]/file" options={{ ...plain, title: "" }} />
            <Stack.Screen
              name="projects/[projectId]/comment"
              options={{ ...sheet(t("claim.comment")), animation: "default" }}
            />
            <Stack.Screen
              name="topics/[topicId]/labels"
              options={{ ...sheet(t("labels.title")), animation: "default" }}
            />
            <Stack.Screen
              name="settings"
              options={{ ...sheet(t("view.settings")), animation: "default" }}
            />
          </Stack.Protected>
          <Stack.Protected guard={!connected}>
            <Stack.Screen name="scan" options={{ ...plain, title: t("phone.scan") }} />
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="sign-in" options={{ ...plain, title: t("signIn.title") }} />
              <Stack.Screen
                name="forgot-password"
                options={{ ...plain, title: t("forgot.title") }}
              />
              <Stack.Screen
                name="two-step-code"
                options={{ ...plain, title: t("twoStep.title") }}
              />
            </Stack.Protected>
          </Stack.Protected>
          <Stack.Screen name="start/[name]" options={{ ...plain, title: "", animation: "none" }} />
        </Stack>
      </WithSidebar>
    </>
  );
}

function LiveUpdates() {
  useLive();
  return null;
}
