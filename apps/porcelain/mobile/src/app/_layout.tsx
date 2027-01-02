import "../ui/theme.css";
import {
  createPorcelainQueryClient,
  finishesReview,
  keepOffline,
  porcelain,
  porcelainOnboarding,
  RecordReviewWork,
  useLiveUpdates,
} from "@porcelain/client";
import { translator } from "@porcelain/i18n";
import { AppEntryGate, AppStack, AskForReview, type PhoneAccount } from "@quintal/phone/app";
import { startPhone } from "@quintal/phone/app/start";
import { Stack } from "expo-router";
import { UpdateRequiredScreen } from "../features/account/screens.tsx";
import { WithSidebar } from "../features/home/with-sidebar.tsx";
import { Notifications } from "../features/notifications/notifications.tsx";
import { useScreenViewed } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { look, useChosenLocale, useLook } from "../kept.ts";
import { server } from "../server.ts";
import { useLanguage, useSheets, useTheme, useWideScreen } from "../ui/index.ts";

export const unstable_settings = { anchor: "index" };

const phone = startPhone({
  product: porcelain,
  translator,
  startIntegrations,
  server,
  createQueryClient: createPorcelainQueryClient,
  keepOffline: async (...kept) => {
    await look.saved();
    return keepOffline(...kept);
  },
  UpdateRequiredScreen,
  useChosenLocale,
});

export const { ErrorBoundary } = phone;

export default function RootLayout() {
  useTheme(useLook()?.theme);
  return (
    <phone.Root>
      <RecordReviewWork analytics={phone.integrations.analytics} />
      <phone.SessionGate>{(account) => <Navigator account={account} />}</phone.SessionGate>
    </phone.Root>
  );
}

function Navigator({ account }: { account: PhoneAccount | undefined }) {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  const wide = useWideScreen();
  const { sheet } = useSheets();
  const beside = {
    headerLargeTitleEnabled: false,
    headerBackVisible: !wide,
    animation: wide ? "none" : "default",
  } as const;
  const above = { headerLargeTitleEnabled: false } as const;
  return (
    <AppEntryGate account={account} flow={porcelainOnboarding}>
      {(opens) => (
        <>
          <AskForReview counts={finishesReview} />
          {opens.reads ? <WhileReading /> : null}
          <WithSidebar shown={opens.reads}>
            <AppStack opens={opens} home="index">
              <Stack.Screen
                name="index"
                options={{ title: t("sidebar.title"), headerShown: !wide }}
                listeners={{ focus: viewed("reviews") }}
              />
              <Stack.Screen
                name="topics/[topicId]/index"
                options={{ ...beside, title: "" }}
                listeners={{ focus: viewed("review") }}
              />
              <Stack.Screen
                name="topics/[topicId]/proof"
                options={{ ...above, title: t("proof.title") }}
                listeners={{ focus: viewed("proof") }}
              />
              <Stack.Screen
                name="topics/[topicId]/comment"
                options={({ route }) =>
                  sheet(t("draft" in (route.params ?? {}) ? "comment.start" : "comment.all"))
                }
                listeners={{ focus: viewed("comment") }}
              />
              <Stack.Screen
                name="topics/[topicId]/labels"
                options={sheet(t("labels.title"))}
                listeners={{ focus: viewed("labels") }}
              />
              <Stack.Screen
                name="projects/[projectId]/code"
                options={{ ...beside, title: t("code.title") }}
                listeners={{ focus: viewed("code") }}
              />
              <Stack.Screen
                name="projects/[projectId]/file"
                options={{ ...above, title: "" }}
                listeners={{ focus: viewed("file") }}
              />
              <Stack.Screen
                name="projects/[projectId]/patterns"
                options={{ ...above, title: "" }}
                listeners={{ focus: viewed("patterns") }}
              />
              <Stack.Screen
                name="projects/[projectId]/pattern"
                options={{ ...above, title: "" }}
                listeners={{ focus: viewed("pattern") }}
              />
              <Stack.Screen
                name="projects/[projectId]/thread"
                options={sheet(t("patterns.thread.title"))}
                listeners={{ focus: viewed("thread") }}
              />
            </AppStack>
          </WithSidebar>
        </>
      )}
    </AppEntryGate>
  );
}

function WhileReading() {
  useLiveUpdates();
  return <Notifications />;
}
