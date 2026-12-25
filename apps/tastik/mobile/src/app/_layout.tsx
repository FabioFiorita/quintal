import "../ui/theme.css";
import { followNetwork, restoreOffline } from "@quintal/api/mobile";
import { MenuTapGuard } from "@quintal/apple/mobile/menu-tap-guard";
import { pickLocale } from "@quintal/i18n/locales";
import { reportUncaughtErrors } from "@quintal/integrations/mobile";
import {
  createTastikQueryClient,
  keepOffline,
  onUnseenRemovalFailure,
  sessionQueryOptions,
  TastikClientProvider,
  useSession,
} from "@tastik/client";
import { forgetJourneyOnSignOut } from "@quintal/onboarding/client";
import { translator } from "@tastik/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { Suspense, use, type ReactNode } from "react";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { Alert } from "react-native";
import { IntegrationsProvider, useIntegrations } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { changeProblem, problemMessage } from "../features/lists/problems.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { OpenPaywallOnRefusal } from "../features/paywall/open-on-refusal.tsx";
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { UnexpectedErrorScreen } from "../features/unexpected-error/screen.tsx";
import { UpdateRequiredScreen } from "../features/update-required/screen.tsx";
import { OpenRequestedPages } from "../features/widgets/open-requested-pages.tsx";
import { startWidgets } from "../features/widgets/start.ts";
import { startClient } from "../server.ts";
import { fontFamily } from "../ui/font.ts";
import {
  AppRoot,
  KeepFirstScreenUnder,
  ErrorState,
  LanguageProvider,
  Loading,
  paywallRoute,
  refetchWhenAppReturns,
  useLanguage,
  useSheets,
  useStackOptions,
  useWideScreen,
} from "../ui/index.ts";

export const unstable_settings = { anchor: "index" };

const sheetsOverFirstScreen = ["/account"] as const;

const locale = pickLocale(getLocales().map(({ languageTag }) => languageTag));
const integrations = startIntegrations(locale);
reportUncaughtErrors(integrations.reporting);
refetchWhenAppReturns();
followNetwork();
const { client, server, keepsData, versionGate } = startClient(locale);

const queryClient = createTastikQueryClient(client);
forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, integrations.onboarding);
forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, integrations.starterList);
const restored = restoreOffline(queryClient, keepsData ? keepOffline : undefined);
onUnseenRemovalFailure(queryClient, (error) => {
  const t = translator(locale);
  Alert.alert(changeProblem(t, error) ?? t("lists.saveFailure"), undefined, [
    { text: t("app.close") },
  ]);
});
startWidgets({ client, queryClient, server, ready: restored, reporting: integrations.reporting });

function routeName(path: string) {
  return path === "/" ? "index" : path.slice(1);
}

function organizesOneItem(params: object | undefined) {
  return params !== undefined && "item" in params && params.item !== undefined;
}

function Navigator() {
  use(restored);
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const session = useSession();
  const signedIn = session.data != null;
  const verified = session.data?.account.emailVerified === true;
  const screenOptions = useStackOptions({ headingFont: fontFamily });
  const { screenLayout, sheet, sheetOnTablet } = useSheets({ closeLabel: t("app.close") });
  const wide = useWideScreen();
  if (session.isPending) return <Loading label={t("app.title")} />;
  if (session.isError && session.data === undefined) {
    return (
      <ErrorState
        title={problemMessage(t, session.error)}
        retryLabel={t("app.retry")}
        onRetry={() => void session.refetch()}
      />
    );
  }
  return (
    <EntryGate signedIn={signedIn} verified={verified}>
      {({ signsIn, confirmsEmail, ready, reads, welcomes, firstScreen }) => (
        <>
          <OpenPaywallOnRefusal />
          <KeepFirstScreenUnder
            sheets={sheetsOverFirstScreen}
            firstScreen={firstScreen}
            allowed={ready}
          />
          <AskForReview />
          {reads ? <OpenRequestedPages /> : null}
          <Stack screenOptions={screenOptions} screenLayout={screenLayout}>
            <Stack.Protected guard={signsIn} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="sign-in"
                options={{ title: t("signIn.title"), headerLargeTitleEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "sign-in", locale }) }}
              />
              <Stack.Screen
                name="forgot-password"
                options={{ title: t("forgot.title"), headerLargeTitleEnabled: false }}
              />
              <Stack.Screen
                name="two-step-code"
                options={{ title: t("twoStep.title"), headerLargeTitleEnabled: false }}
              />
            </Stack.Protected>
            <Stack.Protected guard={confirmsEmail} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="verify-email"
                options={{ title: t("verifyEmail.title"), headerShown: false }}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "verify-email", locale }),
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={welcomes} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="welcome"
                options={{ headerShown: false, title: "", headerLargeTitleEnabled: false }}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "onboarding", locale }),
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={reads} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="index"
                options={{ title: t("lists.title"), gestureEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "lists", locale }) }}
              />
              <Stack.Screen
                name="lists/[listId]/index"
                options={{
                  title: "",
                  headerLargeTitleEnabled: false,
                  animation: wide ? "none" : "default",
                }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "list", locale }) }}
              />
              <Stack.Screen
                name="search"
                options={{ title: t("search.title"), headerLargeTitleEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "search", locale }) }}
              />
              <Stack.Screen
                name="first-list"
                options={{ headerShown: false, title: "", headerLargeTitleEnabled: false }}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "onboarding", locale }),
                }}
              />
              <Stack.Screen
                name="new-list"
                options={sheet(t("lists.new"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "new-list", locale }) }}
              />
              <Stack.Screen
                name="lists/[listId]/edit"
                options={sheet(t("editList.title"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "edit-list", locale }) }}
              />
              <Stack.Screen
                name="lists/[listId]/tags"
                options={sheetOnTablet(t("tags.title"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "tags", locale }) }}
              />
              <Stack.Screen
                name="lists/[listId]/members"
                options={sheetOnTablet(t("sharing.title"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "members", locale }) }}
              />
              <Stack.Screen
                name="lists/[listId]/organize"
                options={({ route }) =>
                  organizesOneItem(route.params)
                    ? sheet(t("capture.organize"), { height: "content" })
                    : sheet(t("organize.items"))
                }
                listeners={{ focus: () => analytics.screenViewed({ screen: "organize", locale }) }}
              />
              <Stack.Screen
                name="lists/[listId]/items/[itemId]"
                options={sheet(t("editItem.title"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "edit-item", locale }) }}
              />
            </Stack.Protected>
            <Stack.Protected guard={ready} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="subscribe"
                options={(position) =>
                  paywallRoute(position, { title: "", headerLargeTitleEnabled: false })
                }
                listeners={{ focus: () => analytics.screenViewed({ screen: "paywall", locale }) }}
              />
              <Stack.Screen
                name="import"
                options={{ title: "", headerLargeTitleEnabled: false, gestureEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "import", locale }) }}
              />
              <Stack.Screen
                name="account"
                options={{ ...sheet(t("settings.title")), headerShown: false }}
              />
            </Stack.Protected>
          </Stack>
        </>
      )}
    </EntryGate>
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppRoot>
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
          </TastikClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>
    </AppRoot>
  );
}

function Starting() {
  const { t } = useLanguage();
  return <Loading label={t("app.title")} />;
}

export default function RootLayout() {
  return (
    <Providers>
      <MenuTapGuard />
      <Suspense fallback={<Starting />}>
        <Navigator />
      </Suspense>
      <UpdateRequiredScreen gate={versionGate} />
    </Providers>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <Providers>
      <UnexpectedErrorScreen {...props} />
    </Providers>
  );
}
