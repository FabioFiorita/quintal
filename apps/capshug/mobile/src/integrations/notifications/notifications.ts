import {
  doseCategories,
  pushDataSchema,
  snoozeMinutes,
  type DoseVerb,
  type PushData,
  type SnoozeMinutes,
} from "@capshug/contracts";

export type NotificationPermission = "undetermined" | "granted" | "denied";

export type CriticalAlerts = "unsupported" | "not_asked" | "off" | "on";

export type ReminderAction = { kind: "take" } | { kind: "snooze"; minutes: SnoozeMinutes };

export type DoseReminder = Extract<PushData, { kind: "doses_due" | "doses_follow_up" }>;

export interface ActionResponse {
  action: ReminderAction;
  reminder: DoseReminder;
}

export interface Notice {
  title: string;
  body: string;
}

export interface ReminderLabels {
  channel: string;
  take: Record<DoseVerb, string>;
  snooze: Record<SnoozeMinutes, string>;
}

export interface Notifications {
  permission(): Promise<NotificationPermission>;
  requestPermission(): Promise<NotificationPermission>;
  criticalAlerts(): Promise<CriticalAlerts>;
  requestCriticalAlerts(): Promise<CriticalAlerts>;
  deviceId(): Promise<string>;
  getPushToken(): Promise<string | null>;
  registerCategories(labels: ReminderLabels): Promise<void>;
  onActionResponse(listener: (response: ActionResponse) => Promise<void> | void): () => void;
  onOpen(listener: (push: PushData) => Promise<void> | void): () => void;
  onSilentClear(listener: (doseIds: readonly string[]) => Promise<void> | void): () => void;
  dismissNotifications(doseIds: readonly string[]): Promise<void>;
  showNotice(notice: Notice): Promise<void>;
  hasOldAppReminders(): Promise<boolean>;
  clearOldAppReminders(): Promise<void>;
  openSystemSettings(): Promise<void>;
}

export const reminderCategories = doseCategories;

export interface CategoryAction {
  id: string;
  label: string;
}

const takeActionId = "take";
const snoozeActionId = (minutes: SnoozeMinutes) => `snooze-${minutes}`;

export function categoryActions(labels: ReminderLabels, verb: DoseVerb): CategoryAction[] {
  return [
    { id: takeActionId, label: labels.take[verb] },
    ...snoozeMinutes.map((minutes) => ({
      id: snoozeActionId(minutes),
      label: labels.snooze[minutes],
    })),
  ];
}

function actionFrom(id: string): ReminderAction | null {
  if (id === takeActionId) return { kind: "take" };
  const minutes = snoozeMinutes.find((choice) => snoozeActionId(choice) === id);
  return minutes === undefined ? null : { kind: "snooze", minutes };
}

function pushData(data: unknown) {
  const parsed = pushDataSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export function actionResponse(actionId: string, data: unknown): ActionResponse | null {
  const action = actionFrom(actionId);
  const reminder = pushData(data);
  if (!action || !reminder) return null;
  if (reminder.kind !== "doses_due" && reminder.kind !== "doses_follow_up") return null;
  return { action, reminder };
}

export const openActionId = "expo.modules.notifications.actions.DEFAULT";

export function openedPush(actionId: string, data: unknown): PushData | null {
  return actionId === openActionId ? pushData(data) : null;
}

export function resolvedDoses(data: unknown): readonly string[] | null {
  const resolved = pushData(data);
  return resolved?.kind === "doses_resolved" ? resolved.doseIds : null;
}

export function remindsOfAny(data: unknown, doseIds: readonly string[]) {
  const reminder = pushData(data);
  if (reminder?.kind !== "doses_due" && reminder?.kind !== "doses_follow_up") return false;
  return reminder.doses.some(({ id }) => doseIds.includes(id));
}

export function listeners<Value>() {
  const all = new Set<(value: Value) => Promise<void> | void>();
  return {
    add: (listener: (value: Value) => Promise<void> | void) => {
      all.add(listener);
      return () => {
        all.delete(listener);
      };
    },
    emit: async (value: Value) => {
      await Promise.all([...all].map(async (listener) => listener(value)));
    },
  };
}

export function openings() {
  const opened = listeners<PushData>();
  let listening = 0;
  let waiting: PushData | null = null;
  return {
    add: (listener: (push: PushData) => Promise<void> | void) => {
      listening += 1;
      const stop = opened.add(listener);
      if (waiting !== null) {
        const push = waiting;
        waiting = null;
        void listener(push);
      }
      return () => {
        listening -= 1;
        stop();
      };
    },
    emit: async (push: PushData) => {
      if (listening === 0) {
        waiting = push;
        return;
      }
      await opened.emit(push);
    },
  };
}
