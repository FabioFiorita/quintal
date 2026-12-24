import { AiFeaturesRow } from "@quintal/ai/mobile";
import { SettingsScreen } from "@quintal/auth/mobile";
import { SubscriptionSection } from "@quintal/subscriptions/mobile";
import { useConnectedAssistants } from "@tastik/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { useAccountAiChoice } from "../ai/consent.ts";
import { ImportSection } from "../import/screen.tsx";
import { useManageSubscription } from "../paywall/manage-subscription.ts";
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
      sections={<TastikSections />}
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
