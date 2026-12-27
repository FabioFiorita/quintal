import "../ui/theme.css";
import { capshug, isDoseTaken, keepOffline } from "@capshug/client";
import { doseVerb } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { keepAppleWidgetsCurrent, recordAppleUsage } from "@quintal/apple/mobile";
import { AskForReview, PhoneStack, type EntryGateProps } from "@quintal/phone";
import { OpenRequestedPages, startPhone } from "@quintal/phone/start";
import { router, Stack } from "expo-router";
import { appGroup, appLink } from "../../identity.ts";
import { UpdateRequiredScreen } from "../features/account/screens.tsx";
import { RecordMedicineAdded } from "../features/add-medicine/record-medicine-added.tsx";
import { startAlarms } from "../features/alarms/start.ts";
import { RecordDosesTaken } from "../features/doses-taken/record-doses-taken.tsx";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/query-client.ts";
import { ChosenPersonProvider, useChosenPerson } from "../features/people/chosen.tsx";
import { listenForReminders } from "../features/reminders/listen.ts";
import { onScheduleChange } from "../features/reminders/schedule-changes.ts";
import { todayPage } from "../features/spotlight/requested-page-link.ts";
import { appShortcuts } from "../features/widgets/shortcuts.ts";
import { useScreenViewed } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { server } from "../server.ts";
import { useLanguage, useSheets } from "../ui/index.ts";

export const unstable_settings = { anchor: "(tabs)" };

const phone = startPhone({
  product: capshug,
  translator,
  startIntegrations,
  server,
  createQueryClient: createAppQueryClient,
  keepOffline,
  UpdateRequiredScreen,
});
const { client, queryClient } = phone;
const { notifications, alarms } = phone.integrations;
listenForReminders({ ...phone, notifications });
keepAppleWidgetsCurrent(
  {
    ...phone,
    snapshot: () => client.widgetSnapshot(),
    onChange: (refresh) => onScheduleChange(client, queryClient, refresh),
  },
  { appGroup, shortcuts: appShortcuts },
);
recordAppleUsage(phone, appGroup);
startAlarms({ ...phone, notifications, alarms });

export const { ErrorBoundary } = phone;

export default function RootLayout() {
  return (
    <phone.Root>
      <AskForReview counts={isDoseTaken} />
      <RecordDosesTaken />
      <RecordMedicineAdded />
      <ChosenPersonProvider>
        <phone.SessionGate>{(account) => <Navigator account={account} />}</phone.SessionGate>
      </ChosenPersonProvider>
    </phone.Root>
  );
}

function Navigator({ account }: Pick<EntryGateProps, "account">) {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  const { sheet } = useSheets();
  return (
    <EntryGate account={account}>
      {({ opensAddMedicine, openedAddMedicine, ...opens }) => (
        <>
          {opens.reads ? <OpenPagesFromOutside /> : null}
          <PhoneStack
            opens={opens}
            home="(tabs)"
            paywall={sheet("")}
            besideWelcome={
              <Stack.Screen
                name="privacy"
                options={{ title: t("privacy.title"), headerLargeTitleEnabled: false }}
                listeners={{ focus: viewed("privacy") }}
              />
            }
          >
            <Stack.Screen
              name="(tabs)"
              options={{ headerShown: false, gestureEnabled: false, title: t("today.title") }}
              listeners={{
                focus: () => {
                  if (!opensAddMedicine) return;
                  openedAddMedicine();
                  router.navigate("/medicines/add");
                },
              }}
            />
            <Stack.Screen
              name="doses/[doseId]/taken"
              options={sheet(t("tookIt.title", { context: doseVerb() }), { height: "content" })}
              listeners={{ focus: viewed("took-it") }}
            />
            <Stack.Screen
              name="medicines/add"
              options={{ ...sheet(t("medicineForm.newTitle")), headerShown: false }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/edit"
              options={sheet(t("medicineForm.editTitle"))}
              listeners={{
                focus: viewed("edit-medicine"),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/treatment-limit"
              options={sheet(t("courseEnd.title"), { height: "content" })}
              listeners={{
                focus: viewed("treatment-limit"),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/pause"
              options={sheet(t("pause.title"), { height: "content" })}
              listeners={{
                focus: viewed("pause-until"),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/refill"
              options={sheet(t("refill.title"))}
              listeners={{ focus: viewed("refill") }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/take"
              options={sheet(t("takeAsNeeded.title", { context: doseVerb() }), {
                height: "content",
              })}
              listeners={{
                focus: viewed("take-as-needed"),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/stock"
              options={sheet(t("correctStock.title"), { height: "content" })}
              listeners={{
                focus: viewed("correct-stock"),
              }}
            />
            <Stack.Screen
              name="history/[date]/doses/[doseId]"
              options={sheet(t("editDose.title"))}
              listeners={{ focus: viewed("edit-dose") }}
            />
            <Stack.Screen
              name="history/[date]/refills/[refillId]"
              options={sheet(t("editRefill.title"))}
              listeners={{
                focus: viewed("edit-refill"),
              }}
            />
          </PhoneStack>
        </>
      )}
    </EntryGate>
  );
}

function OpenPagesFromOutside() {
  const { showEveryoneToday } = useChosenPerson();
  return (
    <OpenRequestedPages
      appLink={appLink}
      onOpen={(path) => {
        if (path === todayPage) showEveryoneToday();
      }}
    />
  );
}
