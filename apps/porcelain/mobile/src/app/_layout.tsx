import "../ui/theme.css";
import { PorcelainClientProvider, useLiveUpdates, useSession } from "@porcelain/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { WithSidebar } from "../features/home/with-sidebar.tsx";
import { useLook, useSavedSession } from "../kept.ts";
import { LanguageProvider, useChosenLocale, useLanguage } from "../language.ts";
import { porcelain, queries } from "../porcelain.ts";
import {
  AppRoot,
  KeepFirstScreenUnder,
  refetchWhenAppReturns,
  UnexpectedErrorScreen,
  useSheets,
  useStackOptions,
  useTheme,
  useWhenReady,
  useWideScreen,
} from "../ui/index.ts";

export const unstable_settings = { anchor: "index" };

const sheetsOverHome = ["/account"] as const;

void SplashScreen.preventAutoHideAsync();
refetchWhenAppReturns();

export default function RootLayout() {
  const session = useSavedSession();
  const look = useLook();
  const locale = useChosenLocale();
  const ready = session !== undefined && look !== undefined;
  useTheme(look?.theme);
  useWhenReady(ready ? "ready" : undefined, () => SplashScreen.hide());
  if (!ready) return null;
  return (
    <LanguageProvider locale={locale}>
      <QueryClientProvider client={queries}>
        <AppRoot>
          <PorcelainClientProvider value={porcelain}>
            <Screens signedIn={session !== null} />
          </PorcelainClientProvider>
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

function Screens({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const options = useStackOptions();
  const { screenLayout, sheet } = useSheets();
  const plain = { headerLargeTitleEnabled: false } as const;
  const confirmsEmail = useSession().data?.account.emailVerified === false && signedIn;
  const reads = signedIn && !confirmsEmail;
  const redirectTo = confirmsEmail ? "verify-email" : signedIn ? "index" : "sign-in";
  return (
    <>
      {reads ? <LiveUpdates /> : null}
      <KeepFirstScreenUnder sheets={sheetsOverHome} firstScreen="/" allowed={reads} />
      <WithSidebar shown={reads}>
        <Stack
          screenLayout={screenLayout}
          screenOptions={{ ...options, animation: wide ? "none" : "default" }}
        >
          <Stack.Protected guard={reads} redirectTo={redirectTo}>
            <Stack.Screen
              name="index"
              options={{ title: t("sidebar.title"), headerShown: !wide }}
            />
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
              name="projects/[projectId]/ask"
              options={{ ...plain, title: t("ask.title"), headerBackVisible: !wide }}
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
              name="account"
              options={{ ...sheet(t("settings.title")), animation: "default", headerShown: false }}
            />
          </Stack.Protected>
          <Stack.Protected guard={confirmsEmail} redirectTo={redirectTo}>
            <Stack.Screen
              name="verify-email"
              options={{ title: t("verifyEmail.title"), headerShown: false, animation: "none" }}
            />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn} redirectTo={redirectTo}>
            <Stack.Screen
              name="sign-in"
              options={{ ...plain, title: t("signIn.title"), animation: "none" }}
            />
            <Stack.Screen name="forgot-password" options={{ ...plain, title: t("forgot.title") }} />
            <Stack.Screen name="two-step-code" options={{ ...plain, title: t("twoStep.title") }} />
          </Stack.Protected>
          <Stack.Screen name="start/[name]" options={{ ...plain, title: "", animation: "none" }} />
        </Stack>
      </WithSidebar>
    </>
  );
}

function LiveUpdates() {
  useLiveUpdates();
  return null;
}
