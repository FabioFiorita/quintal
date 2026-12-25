import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Alert } from "react-native";
import { useCapshugImport } from "../import/screens.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, Notice, Text, useLanguage, useWhenReady } from "../../ui/index.ts";
import { oldRemindersKey, useImportedHere } from "./old-reminders.ts";
import { useRegistration } from "./device.ts";
import { useNotificationPermission } from "./permission.ts";

export function ReminderHandoff({ scheduled }: { scheduled: boolean }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { offer } = useCapshugImport({ enabled: true });
  const { notifications, reporting } = useIntegrations();
  const permission = useNotificationPermission();
  const { ready, register, current } = useRegistration();
  const imported = useImportedHere();
  const queryClient = useQueryClient();
  const transfer = useMutation({
    networkMode: "always",
    mutationFn: async () => {
      if (!(await register()) || (await notifications.permission()) !== "granted" || !current())
        throw new Error("Reminder registration unavailable");
      await notifications.clearOldAppReminders();
      await queryClient.invalidateQueries({ queryKey: oldRemindersKey });
    },
    onError: (error) => reporting.report(error, { where: "app", fatal: false }),
  });
  useWhenReady(scheduled && imported.data ? ready : undefined, () => transfer.mutate());

  function confirm() {
    Alert.alert(t("reminders.replaceTitle"), t("reminders.replaceDetail"), [
      { text: t("today.cancel"), style: "cancel" },
      { text: t("reminders.replace"), onPress: () => transfer.mutate() },
    ]);
  }

  return (
    <Notice
      title={t("reminders.beforeUpdate")}
      actions={
        <>
          {offer.row === "offer" ? (
            <Button label={t("import.row")} onPress={() => router.navigate("/import")} />
          ) : null}
          {scheduled && permission.status === "denied" ? (
            <Button
              label={t("reminders.openSettings")}
              onPress={() => void permission.openSettings()}
            />
          ) : scheduled && permission.status === "undetermined" ? (
            <Button label={t("reminders.turnOn")} onPress={() => void permission.ask()} />
          ) : imported.isError || (scheduled && ready && transfer.isError) ? (
            <Button
              label={t("app.retry")}
              onPress={() => (imported.isError ? void imported.refetch() : transfer.mutate())}
            />
          ) : scheduled && ready && imported.data === false ? (
            <Button label={t("reminders.replace")} loading={transfer.isPending} onPress={confirm} />
          ) : null}
        </>
      }
    >
      <Text variant="quiet">{t("reminders.beforeUpdateDetail")}</Text>
    </Notice>
  );
}
