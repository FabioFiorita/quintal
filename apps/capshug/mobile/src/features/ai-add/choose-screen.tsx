import { useIsOffline } from "@capshug/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FormScreen, OfflineNote, useLanguage } from "../../ui/index.ts";
import { MethodChoice, type Method } from "./method-choice.tsx";

const stepOf = {
  photo: "/medicines/add/photo",
  describe: "/medicines/add/describe",
  byHand: "/medicines/add/manual",
} as const satisfies Record<Method, string>;

export function ChooseScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const offline = useIsOffline();
  const [method, setMethod] = useState<Method>("photo");
  return (
    <FormScreen>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      <MethodChoice
        method={method}
        onChange={setMethod}
        onContinue={() => router.navigate(stepOf[method])}
      />
    </FormScreen>
  );
}
