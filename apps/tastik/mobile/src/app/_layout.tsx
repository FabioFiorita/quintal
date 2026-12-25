import "../ui/theme.css";
import { keepAppleWidgetsCurrent } from "@quintal/apple/mobile";
import {
  AskForReview,
  OpenRequestedPages,
  PhoneStack,
  startPhone,
  type EntryGateProps,
} from "@quintal/phone";
import {
  isListWork,
  keepOffline,
  onListsChange,
  onUnseenRemovalFailure,
  tastik,
} from "@tastik/client";
import { appLink } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { Stack } from "expo-router";
import { Alert } from "react-native";
import appGroup from "../../app-group.json";
import { UpdateRequiredScreen } from "../features/account/screens.tsx";
import { changeProblem } from "../features/lists/problems.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/query-client.ts";
import { appShortcuts } from "../features/widgets/shortcuts.ts";
import { useScreenViewed } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { startClient } from "../server.ts";
import { useLanguage, useSheets, useWideScreen } from "../ui/index.ts";

export const unstable_settings = { anchor: "index" };

const phone = startPhone({
  product: tastik,
  translator,
  startIntegrations,
  startClient,
  createQueryClient: createAppQueryClient,
  keepOffline,
  UpdateRequiredScreen,
});
const { t, client, queryClient } = phone;
onUnseenRemovalFailure(queryClient, (error) =>
  Alert.alert(changeProblem(t, error) ?? t("lists.saveFailure"), undefined, [
    { text: t("app.close") },
  ]),
);
keepAppleWidgetsCurrent(
  {
    ...phone,
    snapshot: () => client.widgetSnapshot(),
    onChange: (refresh) => onListsChange(client, queryClient, refresh),
  },
  { appGroup: appGroup.id, shortcuts: appShortcuts },
);

function organizesOneItem(params: object | undefined) {
  return params !== undefined && "item" in params && params.item !== undefined;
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
          {opens.reads ? <OpenRequestedPages appLink={appLink} /> : null}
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

export default function RootLayout() {
  return (
    <phone.Root>
      <phone.SessionGate>{(account) => <Navigator account={account} />}</phone.SessionGate>
    </phone.Root>
  );
}

export const { ErrorBoundary } = phone;
