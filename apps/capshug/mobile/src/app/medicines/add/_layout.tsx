import { useAiChoice } from "@quintal/ai/client";
import { Stack } from "expo-router";
import { AddMedicineFlow } from "../../../features/ai-add/flow.tsx";
import { useAccountAiChoice } from "../../../features/ai-add/notice.ts";
import { useIntegrations } from "../../../integrations/provider.ts";
import { headingFont } from "../../../ui/font.ts";
import { useLanguage, useSheets, useStackOptions } from "../../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function AddMedicineLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const firstScreen =
    useAiChoice(useAccountAiChoice())?.enabled === false ? "add-medicine" : "ai-add";
  const screenOptions = useStackOptions({ headingFont });
  const { firstSheetStep } = useSheets({ closeLabel: t("medicines.close") });
  const first = firstSheetStep(t("medicineForm.newTitle"));
  const step = (title: string) => ({ ...first, title, headerLeft: undefined });
  return (
    <AddMedicineFlow>
      <Stack screenOptions={screenOptions}>
        <Stack.Screen
          name="index"
          options={first}
          listeners={{ focus: () => analytics.screenViewed({ screen: firstScreen, locale }) }}
        />
        <Stack.Screen name="photo" options={step(t("aiAdd.photo"))} />
        <Stack.Screen name="describe" options={step(t("aiAdd.describe"))} />
        <Stack.Screen name="edit" options={step(t("medicineForm.editTitle"))} />
        <Stack.Screen
          name="manual"
          options={step(t("aiAdd.addManually"))}
          listeners={{ focus: () => analytics.screenViewed({ screen: "add-medicine", locale }) }}
        />
        <Stack.Screen name="review" options={step(t("aiAdd.check"))} />
        <Stack.Screen
          name="privacy"
          options={step(t("privacy.title"))}
          listeners={{ focus: () => analytics.screenViewed({ screen: "privacy", locale }) }}
        />
      </Stack>
    </AddMedicineFlow>
  );
}
