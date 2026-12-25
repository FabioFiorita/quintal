import type { PushData } from "@capshug/contracts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { backgroundTask, createExpoNotifications } from "./expo.ts";
import type { ActionResponse } from "./notifications.ts";
import { testNotifications } from "./testing.ts";

interface Shown {
  identifier: string;
  data: unknown;
}

const phone = vi.hoisted(() => ({
  os: "ios",
  status: "undetermined",
  answer: "granted",
  critical: null as boolean | null,
  criticalAnswer: true,
  projectId: "capshug-project" as string | null,
  shown: [] as Shown[],
  scheduled: [] as string[],
  notices: [] as { content: { title: string; body: string }; trigger: unknown }[],
  alarms: [] as string[],
  alarmsFail: false,
  categories: new Map<string, unknown[]>(),
  channels: new Map<string, unknown>(),
  tasks: new Map<string, (body: { data: unknown }) => Promise<unknown>>(),
  registeredTasks: [] as string[],
  onResponse: [] as ((response: unknown) => void)[],
  onReceived: [] as ((notification: unknown) => void)[],
  handler: null as null | {
    handleNotification: (notification: unknown) => Promise<Record<string, boolean>>;
  },
  last: null as unknown,
  settingsOpened: 0,
  sent: 0,
}));

function notification(identifier: string, data: unknown) {
  return { date: 0, request: { identifier, content: { data } } };
}

vi.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: (handler: typeof phone.handler) => {
    phone.handler = handler;
  },
  addNotificationReceivedListener: (listener: (notification: unknown) => void) => {
    phone.onReceived.push(listener);
    return { remove: () => {} };
  },
  addNotificationResponseReceivedListener: (listener: (response: unknown) => void) => {
    phone.onResponse.push(listener);
    return { remove: () => {} };
  },
  getLastNotificationResponse: () => phone.last,
  clearLastNotificationResponse: () => {
    phone.last = null;
  },
  registerTaskAsync: async (name: string) => {
    phone.registeredTasks.push(name);
    return null;
  },
  getPermissionsAsync: async () => ({
    status: phone.status,
    ios: { allowsCriticalAlerts: phone.critical },
  }),
  requestPermissionsAsync: async (options?: { ios?: { allowCriticalAlerts?: boolean } }) => {
    if (phone.status === "undetermined") phone.status = phone.answer;
    if (options?.ios?.allowCriticalAlerts && phone.critical === null)
      phone.critical = phone.criticalAnswer;
    return { status: phone.status, ios: { allowsCriticalAlerts: phone.critical } };
  },
  getExpoPushTokenAsync: async () => {
    if (!phone.projectId) {
      throw Object.assign(new Error('No "projectId" found.'), {
        code: "ERR_NOTIFICATIONS_NO_EXPERIENCE_ID",
      });
    }
    return { type: "expo", data: `ExponentPushToken[${phone.projectId}]` };
  },
  setNotificationChannelAsync: async (id: string, channel: unknown) => {
    phone.channels.set(id, channel);
    return channel;
  },
  setNotificationCategoryAsync: async (id: string, actions: unknown[]) => {
    phone.categories.set(id, actions);
    return { identifier: id, actions };
  },
  getAllScheduledNotificationsAsync: async () => phone.scheduled,
  getPresentedNotificationsAsync: async () =>
    phone.shown.map(({ identifier, data }) => notification(identifier, data)),
  cancelAllScheduledNotificationsAsync: async () => {
    phone.scheduled = [];
  },
  scheduleNotificationAsync: async (request: (typeof phone.notices)[number]) => {
    phone.notices.push(request);
    return `notice-${phone.notices.length}`;
  },
  dismissNotificationAsync: async (identifier: string) => {
    phone.shown = phone.shown.filter((shown) => shown.identifier !== identifier);
  },
}));

vi.mock("@quintal/apple/mobile", () => ({
  hasScheduledAlarms: async () => phone.alarms.length > 0,
  cancelAllAlarms: async () => {
    if (phone.alarmsFail) throw new Error("AlarmKit couldn't list the alarms.");
    const cancelled = phone.alarms.length;
    phone.alarms = [];
    return cancelled;
  },
}));

vi.mock("expo-task-manager", () => ({
  defineTask: (name: string, task: (body: { data: unknown }) => Promise<unknown>) => {
    phone.tasks.set(name, task);
  },
}));

vi.mock("react-native", () => ({
  Platform: {
    get OS() {
      return phone.os;
    },
  },
  Linking: {
    openSettings: async () => {
      phone.settingsOpened += 1;
    },
  },
}));

function memoryStorage() {
  const saved = new Map<string, string>();
  return {
    getItem: async (key: string) => saved.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

let made = 0;
const newId = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;

function deliver(data: PushData) {
  phone.sent += 1;
  const identifier = `notification-${phone.sent}`;
  phone.shown.push({ identifier, data });
  return identifier;
}

function tapResponse(actionIdentifier: string, data: PushData) {
  return { actionIdentifier, notification: notification(deliver(data), data) };
}

async function runBackgroundTask(data: unknown) {
  const task = phone.tasks.get(backgroundTask);
  if (!task) throw new Error("The background notification task isn't defined.");
  await task({ data });
}

const due: PushData = {
  kind: "doses_due",
  dueAt: "2026-12-04T11:00:00.000Z",
  doses: [{ id: "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a", version: 1 }],
};

describe("expo notifications", () => {
  beforeEach(() => {
    Object.assign(phone, {
      os: "ios",
      status: "undetermined",
      answer: "granted",
      critical: null,
      criticalAnswer: true,
      projectId: "capshug-project",
      shown: [],
      scheduled: [],
      notices: [],
      alarms: [],
      alarmsFail: false,
      registeredTasks: [],
      onResponse: [],
      onReceived: [],
      handler: null,
      last: null,
      settingsOpened: 0,
    });
    phone.categories.clear();
    phone.channels.clear();
    phone.tasks.clear();
  });

  testNotifications((answer, critical) => {
    Object.assign(phone, { status: "undetermined", answer, critical: null });
    phone.criticalAnswer = critical?.answer === "on";
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: critical?.supported ?? false,
    });
    return {
      notifications,
      deliver,
      async respond(actionId, data) {
        for (const listener of phone.onResponse) listener(tapResponse(actionId, data));
        await Promise.resolve();
      },
      silentPush: (data) =>
        runBackgroundTask({ notification: null, data: { dataString: JSON.stringify(data) } }),
      delivered: () => phone.shown.map(({ data }) => data),
      categories: (category) =>
        (
          (phone.categories.get(category) ?? []) as { identifier: string; buttonTitle: string }[]
        ).map(({ identifier, buttonTitle }) => ({ id: identifier, label: buttonTitle })),
      settingsOpened: () => phone.settingsOpened,
      schedule(more) {
        phone.alarms.push(...(more.alarms ?? []));
        phone.scheduled.push(...(more.notifications ?? []));
      },
      scheduled: () => ({ alarms: [...phone.alarms], notifications: [...phone.scheduled] }),
      notices: () => phone.notices.map(({ content }) => content),
    };
  });

  test("the reminder's buttons act from the lock screen without opening the app", async () => {
    await createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    }).registerCategories({
      channel: "Reminders",
      take: {
        take: "Mark as taken",
        use: "Mark as used",
        apply: "Mark as applied",
        inject: "Mark as injected",
      },
      snooze: { 5: "Snooze 5 min", 15: "Snooze 15 min" },
    });
    for (const category of ["dose", "dose_use", "dose_apply", "dose_inject"]) {
      expect(phone.categories.get(category)).toEqual(
        ["take", "snooze-5", "snooze-15"].map((identifier) =>
          expect.objectContaining({ identifier, options: { opensAppToForeground: false } }),
        ),
      );
    }
    expect(phone.channels).toEqual(new Map());
  });

  test("a notice shows now, on Android in the reminder channel", async () => {
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    });
    await notifications.showNotice({ title: "Dose not recorded", body: "Open Capshug." });
    expect(phone.notices.map(({ trigger }) => trigger)).toEqual([{ channelId: "default" }]);
  });

  test("REM-8: Android has no critical alerts, even in the build that declares them", async () => {
    phone.os = "android";
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: true,
    });
    await expect(notifications.requestCriticalAlerts()).resolves.toBe("unsupported");
    await expect(notifications.permission()).resolves.toBe("undetermined");
  });

  test("Android gets the reminder channel before anything asks for permission", async () => {
    phone.os = "android";
    await createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    }).registerCategories({
      channel: "Lembretes",
      take: {
        take: "Marcar como tomada",
        use: "Marcar como usada",
        apply: "Marcar como aplicada",
        inject: "Marcar como aplicada",
      },
      snooze: { 5: "Adiar 5 min", 15: "Adiar 15 min" },
    });
    expect(phone.channels.get("default")).toEqual({ name: "Lembretes", importance: 4 });
  });

  test("a button tapped while the app is in the background reaches the app through the task", async () => {
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    });
    expect(phone.registeredTasks).toEqual([backgroundTask]);
    const heard: ActionResponse[] = [];
    notifications.onActionResponse((response) => {
      heard.push(response);
    });
    await runBackgroundTask(tapResponse("snooze-15", due));
    expect(heard).toEqual([{ action: { kind: "snooze", minutes: 15 }, reminder: due }]);
  });

  test("a button acts once on Android, where the background task gets the reminder as text", async () => {
    phone.os = "android";
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    });
    const heard: ActionResponse[] = [];
    notifications.onActionResponse((response) => {
      heard.push(response);
    });
    const response = tapResponse("take", due);
    await runBackgroundTask({
      ...response,
      notification: {
        ...response.notification,
        request: {
          ...response.notification.request,
          content: { dataString: JSON.stringify(due) },
        },
      },
    });
    for (const listener of phone.onResponse) listener(response);
    expect(heard).toEqual([{ action: { kind: "take" }, reminder: due }]);
  });

  test("the button that started the app is handled once", async () => {
    const response = tapResponse("take", due);
    phone.last = response;
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    });
    const heard: ActionResponse[] = [];
    notifications.onActionResponse((answer) => {
      heard.push(answer);
    });
    for (const listener of phone.onResponse) listener(response);
    await Promise.resolve();
    expect(heard).toEqual([{ action: { kind: "take" }, reminder: due }]);
    expect(phone.last).toBeNull();
  });

  test("a silent push that arrives while the app is open clears without showing anything", async () => {
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    });
    const cleared: (readonly string[])[] = [];
    notifications.onSilentClear((doseIds) => {
      cleared.push(doseIds);
    });
    const resolved: PushData = { kind: "doses_resolved", doseIds: [due.doses[0]!.id] };
    for (const listener of phone.onReceived) listener(notification("silent", resolved));
    await Promise.resolve();
    expect(cleared).toEqual([resolved.doseIds]);
    await expect(
      phone.handler?.handleNotification(notification("silent", resolved)),
    ).resolves.toMatchObject({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
    });
    await expect(
      phone.handler?.handleNotification(notification("due", due)),
    ).resolves.toMatchObject({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
    });
  });

  test("gives no push token, instead of failing, while the app has no Expo project", async () => {
    phone.status = "granted";
    phone.projectId = null;
    const notifications = createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    });
    await expect(notifications.getPushToken()).resolves.toBeNull();
  });

  test("REM-17: the old app's alarms stay cancelled across launches, and the app's own alarms stay", async () => {
    const storage = memoryStorage();
    phone.alarms = ["1d6f0b52-3c1e-4f0a-9a57-1c2b3d4e5f60"];
    const firstLaunch = createExpoNotifications({ storage, newId, criticalAlerts: false });
    expect(await firstLaunch.hasOldAppReminders()).toBe(true);
    await firstLaunch.clearOldAppReminders();
    expect(phone.alarms).toEqual([]);
    phone.alarms = ["3f8b2d74-5e3a-4b2c-9c79-3e4d5f6a7b82"];
    await createExpoNotifications({ storage, newId, criticalAlerts: false }).clearOldAppReminders();
    expect(phone.alarms).toEqual(["3f8b2d74-5e3a-4b2c-9c79-3e4d5f6a7b82"]);
  });

  test("REM-17: a launch that couldn't cancel the old alarms tries again on the next one", async () => {
    const storage = memoryStorage();
    phone.alarms = ["1d6f0b52-3c1e-4f0a-9a57-1c2b3d4e5f60"];
    phone.alarmsFail = true;
    await expect(
      createExpoNotifications({ storage, newId, criticalAlerts: false }).clearOldAppReminders(),
    ).rejects.toThrow("AlarmKit");
    phone.alarmsFail = false;
    await createExpoNotifications({ storage, newId, criticalAlerts: false }).clearOldAppReminders();
    expect(phone.alarms).toEqual([]);
  });

  test("REM-17: Android has no old app, so nothing is cancelled there", async () => {
    phone.os = "android";
    phone.scheduled = ["capshug-own"];
    phone.alarmsFail = true;
    await createExpoNotifications({
      storage: memoryStorage(),
      newId,
      criticalAlerts: false,
    }).clearOldAppReminders();
    expect(phone.scheduled).toEqual(["capshug-own"]);
  });

  test("keeps the device id across launches", async () => {
    const storage = memoryStorage();
    const first = await createExpoNotifications({
      storage,
      newId,
      criticalAlerts: false,
    }).deviceId();
    await expect(
      createExpoNotifications({ storage, newId, criticalAlerts: false }).deviceId(),
    ).resolves.toBe(first);
  });
});
