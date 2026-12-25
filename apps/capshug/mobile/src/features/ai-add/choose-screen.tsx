import { useTrackingAccess } from "../paywall/gate.ts";
import { useIsOffline } from "@capshug/client";
import { useAiChoice } from "@quintal/ai/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActionScreen, OfflineNote, useLanguage } from "../../ui/index.ts";
import { AddMedicineScreen } from "../add-medicine/screen.tsx";
import { ForWhom } from "../people/person-choice.tsx";
import { MethodChoice, type Method } from "./method-choice.tsx";
import { useAccountAiChoice } from "./consent.ts";

const stepOf = {
  photo: "/medicines/add/photo",
  describe: "/medicines/add/describe",
  byHand: "/medicines/add/manual",
} as const satisfies Record<Method, string>;

export function ChooseScreen() {
  const { basic } = useTrackingAccess();
  const choice = useAiChoice(useAccountAiChoice());
  if (choice === undefined) return null;
  if (basic || !choice.enabled) return <AddMedicineScreen />;
  return <MethodScreen />;
}

function MethodScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const offline = useIsOffline();
  const [method, setMethod] = useState<Method>("photo");
  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      <ForWhom />
      <MethodChoice
        method={method}
        onChange={setMethod}
        onContinue={() => router.navigate(stepOf[method])}
      />
    </ActionScreen>
  );
}
