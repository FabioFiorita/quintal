import { AiFeaturesRow } from "@quintal/ai/mobile";
import { DeveloperSections } from "@quintal/phone";
import { useMedicines, usePeople } from "@capshug/client";
import { useRouter } from "expo-router";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { useAccountAiChoice } from "../ai-add/consent.ts";
import { ImportSection } from "../import/screens.ts";
import { SubscriptionSection } from "../paywall/screens.ts";
import { useNotificationPermission } from "../reminders/permission.ts";
import { remindersStatusText } from "../reminders/settings.tsx";
import { SettingsScreen } from "../account/screens.tsx";

export function SettingsHome() {
  return (
    <SettingsScreen
      subscription={<SubscriptionSection />}
      sections={<CapshugSections />}
      preferences={
        <>
          <AiFeaturesRow choice={useAccountAiChoice()} />
          <ImportSection />
        </>
      }
      developer={<DeveloperSections />}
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
