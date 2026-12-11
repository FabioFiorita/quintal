import { ScenePanel } from "@quintal/onboarding/mobile";
import { useState } from "react";
import { View } from "react-native";
import {
  ActionScreen,
  CapsuleHeart,
  Enter,
  Icon,
  MainAction,
  Rise,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { useKeptPurchaseSeen } from "../paywall/entry-gate.tsx";

function KeptPlan() {
  const { t } = useLanguage();
  return (
    <ScenePanel>
      <View className="items-center">
        <CapsuleHeart width={120} delay={200} />
      </View>
      <Enter delay={500} from="below">
        <View className="min-h-16 flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4">
          <View className="size-8 items-center justify-center rounded-full bg-medicine-green">
            <Icon name="check" size={16} bold tone="onTick" />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="label">{t("keptPurchase.plan")}</Text>
            <Text variant="quiet">{t("subscription.forGood")}</Text>
          </View>
        </View>
      </Enter>
    </ScenePanel>
  );
}

export function KeptPurchaseScreen() {
  const { t } = useLanguage();
  const seen = useKeptPurchaseSeen();
  const [leaving, setLeaving] = useState(false);
  return (
    <ActionScreen>
      <View className="gap-5">
        <Rise order={0}>
          <KeptPlan />
        </Rise>
        <Rise order={1}>
          <View className="gap-2">
            <Text variant="title">{t("keptPurchase.title")}</Text>
            <Text variant="quiet">{t("keptPurchase.lead")}</Text>
          </View>
        </Rise>
      </View>
      <MainAction
        label={t("keptPurchase.continue")}
        loading={leaving}
        onPress={() => {
          setLeaving(true);
          seen().catch(() => setLeaving(false));
        }}
      />
    </ActionScreen>
  );
}
