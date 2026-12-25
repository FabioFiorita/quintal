import { AiFeaturesRow } from "@quintal/ai/mobile";
import { DeveloperSections } from "@quintal/phone";
import { useConnectedAssistants } from "@tastik/client";
import { useRouter } from "expo-router";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { useAccountAiChoice } from "../ai/consent.ts";
import { ImportSection } from "../import/screens.ts";
import { SubscriptionSection } from "../paywall/screens.ts";
import { SettingsScreen } from "../account/screens.tsx";

export function SettingsHome() {
  return (
    <SettingsScreen
      subscription={<SubscriptionSection />}
      sections={<TastikSections />}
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

function TastikSections() {
  const { t } = useLanguage();
  const router = useRouter();
  const connected = useConnectedAssistants().data?.length ?? 0;
  return (
    <Rows>
      <LinkRow
        label={t("account.assistants")}
        value={connected > 0 ? String(connected) : undefined}
        onPress={() => router.navigate("/account/assistants")}
      />
    </Rows>
  );
}
