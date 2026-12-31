import "../ui/theme.css";
import { keepAppleWidgetsCurrent, recordAppleUsage } from "@quintal/apple/mobile";
import { AskForReview, PhoneStack, type EntryGateProps } from "@quintal/phone";
import { OpenRequestedPages, startPhone } from "@quintal/phone/start";
import {
  isListWork,
  keepOffline,
  onListsChange,
  onUnseenRemovalFailure,
  RecordAiUsed,
  tastik,
} from "@tastik/client";
import { scheme } from "../../identity.json";
import { translator } from "@tastik/i18n";
import { Stack } from "expo-router";
import { appGroup } from "../../identity.json";
import { UpdateRequiredScreen } from "../features/account/screens.tsx";
import { changeProblem } from "../features/lists/problems.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/query-client.ts";
import { appShortcuts } from "../features/widgets/shortcuts.ts";
import { useScreenViewed } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { server } from "../server.ts";
import { tellProblem, useLanguage, useSheets, useWideScreen } from "../ui/index.ts";

export const unstable_settings = { anchor: "index" };

const phone = startPhone({
  product: tastik,
  translator,
  startIntegrations,
  server,
  createQueryClient: createAppQueryClient,
  keepOffline,
  UpdateRequiredScreen,
});
const { t, client, queryClient } = phone;
onUnseenRemovalFailure(queryClient, (error) =>
  tellProblem(t, changeProblem(t, error) ?? t("lists.saveFailure")),
);
keepAppleWidgetsCurrent(
  {
    ...phone,
    snapshot: () => client.widgetSnapshot(),
    onChange: (refresh) => onListsChange(client, queryClient, refresh),
  },
  { appGroup, shortcuts: appShortcuts },
);
recordAppleUsage(phone, appGroup);

export const { ErrorBoundary } = phone;

export default function RootLayout() {
  return (
    <phone.Root>
      <RecordAiUsed analytics={phone.integrations.analytics} />
      <phone.SessionGate>{(account) => <Navigator account={account} />}</phone.SessionGate>
    </phone.Root>
  );
}

function Navigator({ account }: Pick<EntryGateProps, "account">) {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  const { sheet, sheetOnTablet } = useSheets();
  const wide = useWideScreen();
  return (
    <EntryGate account={account}>
      {(opens) => (
        <>
          <AskForReview counts={isListWork} />
          {opens.reads ? <OpenRequestedPages appLink={`${scheme}://`} /> : null}
          <PhoneStack
            opens={opens}
            home="index"
            paywall={{ title: "", headerLargeTitleEnabled: false }}
          >
            <Stack.Screen
              name="index"
              options={{ title: t("lists.title"), gestureEnabled: false }}
              listeners={{ focus: viewed("lists") }}
            />
            <Stack.Screen
              name="lists/[listId]/index"
              options={{
                title: "",
                headerLargeTitleEnabled: false,
                animation: wide ? "none" : "default",
              }}
              listeners={{ focus: viewed("list") }}
            />
            <Stack.Screen
              name="search"
              options={{ title: t("search.title"), headerLargeTitleEnabled: false }}
              listeners={{ focus: viewed("search") }}
            />
            <Stack.Screen
              name="first-list"
              options={{ headerShown: false, title: "", headerLargeTitleEnabled: false }}
              listeners={{
                focus: viewed("onboarding"),
              }}
            />
            <Stack.Screen
              name="new-list"
              options={sheet(t("lists.new"))}
              listeners={{ focus: viewed("new-list") }}
            />
            <Stack.Screen
              name="lists/[listId]/edit"
              options={sheet(t("editList.title"))}
              listeners={{ focus: viewed("edit-list") }}
            />
            <Stack.Screen
              name="lists/[listId]/tags"
              options={sheetOnTablet(t("tags.title"))}
              listeners={{ focus: viewed("tags") }}
            />
            <Stack.Screen
              name="lists/[listId]/members"
              options={sheetOnTablet(t("sharing.title"))}
              listeners={{ focus: viewed("members") }}
            />
            <Stack.Screen
              name="lists/[listId]/organize"
              options={({ route }) =>
                organizesOneItem(route.params)
                  ? sheet(t("capture.organize"), { height: "content" })
                  : sheet(t("organize.items"))
              }
              listeners={{ focus: viewed("organize") }}
            />
            <Stack.Screen
              name="lists/[listId]/items/[itemId]"
              options={sheet(t("editItem.title"))}
              listeners={{ focus: viewed("edit-item") }}
            />
          </PhoneStack>
        </>
      )}
    </EntryGate>
  );
}

function organizesOneItem(params: object | undefined) {
  return params !== undefined && "item" in params && params.item !== undefined;
}
