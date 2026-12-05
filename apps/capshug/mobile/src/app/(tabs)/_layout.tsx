import { NativeTabs } from "expo-router/native-tabs";
import { useLanguage, useTabColors } from "../../ui/index.ts";

export const unstable_settings = { initialRouteName: "(today)" };

export default function TabsLayout() {
  const { t } = useLanguage();
  return (
    <NativeTabs {...useTabColors()}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf="checklist" />
        <NativeTabs.Trigger.Label>{t("today.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(medicines)">
        <NativeTabs.Trigger.Icon sf={{ default: "pills", selected: "pills.fill" }} />
        <NativeTabs.Trigger.Label>{t("medicines.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(history)">
        <NativeTabs.Trigger.Icon sf="calendar" />
        <NativeTabs.Trigger.Label>{t("history.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
