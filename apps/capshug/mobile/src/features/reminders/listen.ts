import {
  onKeptDoseLost,
  refreshAfterChangesElsewhere,
  snoozeDosesMutationOptions,
  takeDosesMutationOptions,
  type CapshugClient,
} from "@capshug/client";
import { doseVerb } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import { sendChange } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import type {
  ActionResponse,
  Notice,
  Notifications,
  ReminderAction,
  ReminderLabels,
} from "../../integrations/notifications/notifications.ts";
import { takenFromNotification } from "../doses-taken/record-doses-taken.tsx";
import { changeAlert } from "../medicines/change-alert.ts";
import { requiresSubscription } from "@quintal/subscriptions/client";

function reminderLabels(t: Translate): ReminderLabels {
  return {
    channel: t("reminders.channel"),
    take: {
      take: t("reminders.take", { context: doseVerb() }),
      use: t("reminders.take", { context: doseVerb("cream") }),
      apply: t("reminders.take", { context: doseVerb("patch") }),
      inject: t("reminders.take", { context: doseVerb("injection") }),
    },
    snooze: { 5: t("reminders.snooze5"), 15: t("reminders.snooze15") },
  };
}

function notSavedNotice(t: Translate, action: ReminderAction): Notice {
  return {
    title: action.kind === "take" ? t("reminders.notRecorded") : t("reminders.notSnoozed"),
    body: t("reminders.needsSubscription"),
  };
}

export function listenForReminders({
  notifications,
  client,
  queryClient,
  t,
  ready,
  reporting,
}: {
  notifications: Notifications;
  client: CapshugClient;
  queryClient: QueryClient;
  t: Translate;
  ready: Promise<unknown>;
  reporting: ErrorReporting;
}) {
  const report = (error: unknown) => reporting.report(error, { where: "app", fatal: false });

  async function act({ action, reminder: { doses, reviewAt } }: ActionResponse) {
    const at = new Date().toISOString();
    await ready;
    await notifications.dismissNotifications(doses.map(({ id }) => id));
    if (action.kind === "take") {
      if (reviewAt && at >= reviewAt) {
        await notifications.showNotice({
          title: t("reminders.notRecorded"),
          body: t("reminders.checkTime"),
        });
        return;
      }
      await sendChange(
        queryClient,
        { ...takeDosesMutationOptions(client), meta: takenFromNotification },
        { doses, takenAt: at },
      );
      return;
    }
    await sendChange(queryClient, snoozeDosesMutationOptions(client), {
      doses,
      minutes: action.minutes,
      snoozedAt: new Date().toISOString(),
    });
  }

  notifications.registerCategories(reminderLabels(t)).catch(report);
  const stopActions = notifications.onActionResponse((response) =>
    act(response).catch(async (error: unknown) => {
      if (!requiresSubscription(error)) return report(error);
      await notifications.showNotice(notSavedNotice(t, response.action)).catch(report);
    }),
  );
  const stopClears = notifications.onSilentClear((doseIds) =>
    Promise.all([
      notifications.dismissNotifications(doseIds),
      refreshAfterChangesElsewhere(queryClient),
    ]).then(() => undefined, report),
  );
  const stopLost = onKeptDoseLost(
    queryClient,
    changeAlert(t, () => t("today.doseNotSaved")),
  );
  return () => {
    stopLost();
    stopActions();
    stopClears();
  };
}
