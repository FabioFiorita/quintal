import "../ui/theme.css";
import { PorcelainClientProvider } from "@porcelain/client";
import { pickLocale } from "@quintal/i18n/locales";
import { QueryClientProvider } from "@tanstack/react-query";
import { useLocales } from "expo-localization";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { WithSidebar } from "../features/home/with-sidebar.tsx";
import { useLive } from "../features/live.ts";
import { useConnection, useLook, type Connection, type Look } from "../kept.ts";
import { LanguageProvider, useLanguage } from "../language.ts";
import { clientFor, queries } from "../machine.ts";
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
  const connection = useConnection();
  const look = useLook();
  const locale = useChosenLocale(look?.language);
  const ready = connection !== undefined && look !== undefined;
  useTheme(look?.theme);
  useWhenReady(ready ? "ready" : undefined, () => SplashScreen.hide());
  if (!ready) return null;
  return (
    <LanguageProvider locale={locale}>
      <QueryClientProvider client={queries}>
        <AppRoot>
          <PorcelainClientProvider value={clientFor(connection ?? nowhere)}>
            <Screens connected={connection !== null} />
          </PorcelainClientProvider>
        </AppRoot>
      </QueryClientProvider>
    </LanguageProvider>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const locale = useChosenLocale(useLook()?.language);
  useWhenReady(error, () => SplashScreen.hide());
  return (
    <LanguageProvider locale={locale}>
      <AppRoot>
        <UnexpectedErrorScreen error={error} retry={retry} errorDetail={({ message }) => message} />
      </AppRoot>
    </LanguageProvider>
  );
}

function useChosenLocale(language: Look["language"] = "system") {
  const device = useLocales().map(({ languageTag }) => languageTag);
  return language === "system" ? pickLocale(device) : language;
}

function Screens({ connected }: { connected: boolean }) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const options = useStackOptions();
  const { screenLayout, sheet } = useSheets();
  const plain = { headerLargeTitleEnabled: false } as const;
  return (
    <>
      {connected ? <LiveUpdates /> : null}
      <WithSidebar shown={connected}>
        {(sidebarButton) => (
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
                  headerLeft: sidebarButton,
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
              <Stack.Screen name="settings" options={{ title: t("view.settings") }} />
            </Stack.Protected>
            <Stack.Protected guard={!connected}>
              <Stack.Screen name="scan" options={{ ...plain, title: t("phone.scan") }} />
            </Stack.Protected>
            <Stack.Screen
              name="start/[name]"
              options={{ ...plain, title: "", animation: "none" }}
            />
          </Stack>
        )}
      </WithSidebar>
    </>
  );
}

function LiveUpdates() {
  useLive();
  return null;
}
