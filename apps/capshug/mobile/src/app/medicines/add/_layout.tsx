import { useAiChoice } from "@quintal/ai/client";
import { Stack } from "expo-router";
import { AddMedicineFlow } from "../../../features/ai-add/flow.tsx";
import { useAccountAiChoice } from "../../../features/ai-add/consent.ts";
import { useScreenViewed } from "../../../integrations/provider.ts";
import { useLanguage, useSheets, useStackOptions } from "../../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function AddMedicineLayout() {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  const firstScreen =
    useAiChoice(useAccountAiChoice())?.enabled === false ? "add-medicine" : "ai-add";
  const screenOptions = useStackOptions();
  const { firstSheetStep, withoutClose } = useSheets();
  const first = firstSheetStep(t("medicineForm.newTitle"));
  const step = (title: string) => ({ ...first, title, ...withoutClose });
  return (
    <AddMedicineFlow>
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="index" options={first} listeners={{ focus: viewed(firstScreen) }} />
        <Stack.Screen name="photo" options={step(t("aiAdd.photo"))} />
        <Stack.Screen name="describe" options={step(t("aiAdd.describe"))} />
        <Stack.Screen name="edit" options={step(t("medicineForm.editTitle"))} />
        <Stack.Screen
          name="manual"
          options={step(t("aiAdd.addManually"))}
          listeners={{ focus: viewed("add-medicine") }}
        />
        <Stack.Screen name="review" options={step(t("aiAdd.check"))} />
        <Stack.Screen
          name="privacy"
          options={step(t("privacy.title"))}
          listeners={{ focus: viewed("privacy") }}
        />
      </Stack>
    </AddMedicineFlow>
  );
}
