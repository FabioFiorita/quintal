import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";
import { useRemindersOnThisDevice } from "../../features/reminders/device.ts";
import { useOpenPushes } from "../../features/reminders/open-pushes.ts";
import { useLanguage, useTabColors } from "../../ui/index.ts";

export const unstable_settings = { initialRouteName: "(today)" };

export default function TabsLayout() {
  const { t } = useLanguage();
  useRemindersOnThisDevice();
  useOpenPushes();
  return (
    <NativeTabs {...useTabColors()} sidebarAdaptable={Platform.OS === "ios" && Platform.isPad}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
        <NativeTabs.Trigger.Label>{t("today.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(medicines)">
        <NativeTabs.Trigger.Icon sf={{ default: "pills", selected: "pills.fill" }} md="pill" />
        <NativeTabs.Trigger.Label>{t("medicines.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(history)">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>{t("history.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(reports)">
        <NativeTabs.Trigger.Icon
          sf={{ default: "chart.bar", selected: "chart.bar.fill" }}
          md="bar_chart"
        />
        <NativeTabs.Trigger.Label>{t("reports.title")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
