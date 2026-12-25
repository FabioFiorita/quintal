import { AiFeaturesRow } from "@quintal/ai/mobile";
import { SettingsScreen } from "@quintal/auth/mobile";
import { SubscriptionSection } from "@quintal/subscriptions/mobile";
import { useMedicines, usePeople } from "@capshug/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { useAccountAiChoice } from "../ai-add/notice.ts";
import { ImportSection } from "../import/screen.tsx";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
import { useNotificationPermission } from "../reminders/permission.ts";
import { remindersStatusText } from "../reminders/settings.tsx";
import { useSettingsApp } from "./app.ts";

export function SettingsHome() {
  const { t } = useLanguage();
  const router = useRouter();
  const { devTools, importDevTools } = useIntegrations();
  const aiChoice = useAccountAiChoice();
  return (
    <SettingsScreen
      app={useSettingsApp()}
      subscription={
        <SubscriptionSection
          subscription={useManageSubscription()}
          onSubscribe={() => router.navigate("/subscribe")}
        />
      }
      sections={<CapshugSections />}
      preferences={
        <>
          <AiFeaturesRow choice={aiChoice} label={t("account.aiFeatures")} />
          <ImportSection />
        </>
      }
      developer={
        <>
          {devTools ? <devTools.Section /> : null}
          {importDevTools ? <importDevTools.Section /> : null}
        </>
      }
    />
  );
}

function CapshugSections() {
  const { t } = useLanguage();
  const router = useRouter();
  const { status } = useNotificationPermission();
  const archived = useMedicines().data?.filter(({ status }) => status === "archived").length ?? 0;
  const people = usePeople().data?.length ?? 0;
  return (
    <Rows>
      <LinkRow
        label={t("people.title")}
        value={people > 1 ? String(people) : undefined}
        onPress={() => router.navigate("/account/people")}
      />
      <LinkRow
        label={t("reminders.title")}
        value={status === undefined ? undefined : remindersStatusText(t, status)}
        onPress={() => router.navigate("/account/reminders")}
      />
      <LinkRow
        label={t("archived.title")}
        value={archived > 0 ? String(archived) : undefined}
        onPress={() => router.navigate("/account/archived")}
      />
    </Rows>
  );
}
