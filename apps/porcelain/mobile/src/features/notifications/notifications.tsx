import { useRegisteredPhone, waitsForAgent } from "@porcelain/client";
import { NotificationRows, useNotificationPermission } from "@quintal/phone/notifications";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { FormScreen, Rows, useLanguage, useSavedChanges, useWhileMounted } from "../../ui/index.ts";
import { Note } from "../settings/titled.tsx";

export function Notifications() {
  useRegistration();
  useAskWhenWaiting();
  useOpenedReviews();
  return null;
}

function useRegistration() {
  const { locale } = useLanguage();
  const { notifications } = useIntegrations();
  const { status } = useNotificationPermission();
  useRegisteredPhone({
    language: locale,
    isAllowed: status === "granted",
    readToken: () => notifications.getPushToken(),
  });
}

function useAskWhenWaiting() {
  const { status, ask } = useNotificationPermission();
  useSavedChanges((mutationKey) => {
    if (status === "undetermined" && waitsForAgent(mutationKey)) void ask();
  });
}

function useOpenedReviews() {
  const router = useRouter();
  const { notifications } = useIntegrations();
  useWhileMounted(() =>
    notifications.onOpen(({ topicId }) =>
      router.navigate({ pathname: "/topics/[topicId]", params: { topicId } }),
    ),
  );
}

export function NotificationsScreen() {
  const { t } = useLanguage();
  return (
    <FormScreen>
      <Note text={t("settings.notifications.body")} />
      <Rows>
        <NotificationRows {...useNotificationPermission()} />
      </Rows>
    </FormScreen>
  );
}
