import type { PushData } from "@capshug/contracts";
import { expect, test } from "vitest";
import type { ScheduledOnPhone } from "./local.ts";
import type { ActionResponse, CategoryAction, Notice, Notifications } from "./notifications.ts";

export interface NotificationsPhone {
  notifications: Notifications;
  deliver(data: PushData): void;
  respond(actionId: string, data: PushData): Promise<void>;
  silentPush(data: PushData): Promise<void>;
  delivered(): readonly unknown[];
  categories(category: string): readonly CategoryAction[];
  settingsOpened(): number;
  schedule(more: Partial<ScheduledOnPhone>): void;
  scheduled(): ScheduledOnPhone;
  notices(): readonly Notice[];
}

const doses = {
  morning: "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a",
  vitamin: "7a2d9b5f-3b9c-4b68-8e1d-2a3f4e5d6c7b",
  evening: "8b3eac60-4cad-4c79-9f2e-3b4a5f6e7d8c",
};

const dueAtEight: PushData = {
  kind: "doses_due",
  dueAt: "2026-12-04T11:00:00.000Z",
  doses: [
    { id: doses.morning, version: 1 },
    { id: doses.vitamin, version: 2 },
  ],
};

const followUp: PushData = { ...dueAtEight, kind: "doses_follow_up" };

const dueAtNine: PushData = {
  kind: "doses_due",
  dueAt: "2026-12-04T12:00:00.000Z",
  doses: [{ id: doses.evening, version: 1 }],
};

const labels = {
  channel: "Reminders",
  take: {
    take: "Mark as taken",
    use: "Mark as used",
    apply: "Mark as applied",
    inject: "Mark as injected",
  },
  snooze: { 5: "Snooze 5 min", 15: "Snooze 15 min" },
};

export interface CriticalBuild {
  supported: boolean;
  answer: "on" | "off";
}

export function testNotifications(
  create: (
    answer: "granted" | "denied",
    critical?: CriticalBuild,
  ) => NotificationsPhone | Promise<NotificationsPhone>,
) {
  test("asks once, and gives a push token only after reminders are allowed", async () => {
    const { notifications } = await create("granted");
    await expect(notifications.permission()).resolves.toBe("undetermined");
    await expect(notifications.getPushToken()).resolves.toBeNull();
    await expect(notifications.requestPermission()).resolves.toBe("granted");
    await expect(notifications.permission()).resolves.toBe("granted");
    await expect(notifications.getPushToken()).resolves.toMatch(/^ExponentPushToken\[.+\]$/);
  });

  test("a refusal stays refused, and the phone's settings open to change it", async () => {
    const phone = await create("denied");
    await expect(phone.notifications.requestPermission()).resolves.toBe("denied");
    await expect(phone.notifications.permission()).resolves.toBe("denied");
    await expect(phone.notifications.getPushToken()).resolves.toBeNull();
    await phone.notifications.openSystemSettings();
    expect(phone.settingsOpened()).toBe(1);
  });

  test("REM-8: critical alerts are asked with notifications, once, and stay as the person answered", async () => {
    const { notifications } = await create("granted", { supported: true, answer: "on" });
    await expect(notifications.criticalAlerts()).resolves.toBe("not_asked");
    await expect(notifications.requestCriticalAlerts()).resolves.toBe("on");
    await expect(notifications.permission()).resolves.toBe("granted");
    await expect(notifications.criticalAlerts()).resolves.toBe("on");

    const refused = await create("granted", { supported: true, answer: "off" });
    await expect(refused.notifications.requestCriticalAlerts()).resolves.toBe("off");
    await expect(refused.notifications.criticalAlerts()).resolves.toBe("off");
    await expect(refused.notifications.requestCriticalAlerts()).resolves.toBe("off");
    await expect(refused.notifications.permission()).resolves.toBe("granted");
  });

  test("REM-8: a build without critical alerts never asks for them", async () => {
    const { notifications } = await create("granted", { supported: false, answer: "on" });
    await expect(notifications.criticalAlerts()).resolves.toBe("unsupported");
    await expect(notifications.requestCriticalAlerts()).resolves.toBe("unsupported");
    await expect(notifications.permission()).resolves.toBe("undetermined");
  });

  test("keeps one device id for this phone", async () => {
    const { notifications } = await create("granted");
    const first = await notifications.deviceId();
    expect(first).toMatch(/^[0-9a-f-]{36}$/i);
    await expect(notifications.deviceId()).resolves.toBe(first);
  });

  test("REM-5: a dose reminder offers Mark as taken and both snoozes, a cream's Mark as used and an injection's Mark as injected", async () => {
    const phone = await create("granted");
    await phone.notifications.registerCategories(labels);
    expect(phone.categories("dose")).toEqual([
      { id: "take", label: "Mark as taken" },
      { id: "snooze-5", label: "Snooze 5 min" },
      { id: "snooze-15", label: "Snooze 15 min" },
    ]);
    expect(phone.categories("dose_use")).toEqual([
      { id: "take", label: "Mark as used" },
      { id: "snooze-5", label: "Snooze 5 min" },
      { id: "snooze-15", label: "Snooze 15 min" },
    ]);
    expect(phone.categories("dose_inject")).toEqual([
      { id: "take", label: "Mark as injected" },
      { id: "snooze-5", label: "Snooze 5 min" },
      { id: "snooze-15", label: "Snooze 15 min" },
    ]);
  });

  test("REM-5: each action reaches the app with the reminder's doses", async () => {
    const phone = await create("granted");
    const heard: ActionResponse[] = [];
    const stop = phone.notifications.onActionResponse((response) => {
      heard.push(response);
    });
    await phone.respond("take", dueAtEight);
    await phone.respond("snooze-5", dueAtEight);
    await phone.respond("snooze-15", followUp);
    await phone.respond("expo.modules.notifications.actions.DEFAULT", dueAtNine);
    await phone.respond("take", { kind: "low_stock", medicineIds: [doses.morning] });
    stop();
    await phone.respond("take", dueAtNine);
    expect(heard).toEqual([
      { action: { kind: "take" }, reminder: dueAtEight },
      { action: { kind: "snooze", minutes: 5 }, reminder: dueAtEight },
      { action: { kind: "snooze", minutes: 15 }, reminder: followUp },
    ]);
  });

  test("RHY-3: tapping a push opens what it's about, also when the tap started the app", async () => {
    const phone = await create("granted");
    const chapter: PushData = { kind: "rhythm_chapter", milestone: 50 };
    await phone.respond("expo.modules.notifications.actions.DEFAULT", chapter);
    const opened: PushData[] = [];
    const stop = phone.notifications.onOpen((push) => {
      opened.push(push);
    });
    await Promise.resolve();
    await phone.respond("expo.modules.notifications.actions.DEFAULT", dueAtNine);
    await phone.respond("take", dueAtEight);
    stop();
    await phone.respond("expo.modules.notifications.actions.DEFAULT", chapter);
    expect(opened).toEqual([chapter, dueAtNine]);
  });

  test("REM-6: a silent push names the doses taken elsewhere, and only reminders listing one go away", async () => {
    const phone = await create("granted");
    const cleared: (readonly string[])[] = [];
    phone.notifications.onSilentClear((doseIds) => {
      cleared.push(doseIds);
    });
    phone.deliver(dueAtEight);
    phone.deliver(dueAtNine);
    await phone.silentPush({ kind: "doses_resolved", doseIds: [doses.vitamin] });
    await phone.silentPush({ kind: "course_end", medicineId: crypto.randomUUID() });
    expect(cleared).toEqual([[doses.vitamin]]);
    await phone.notifications.dismissNotifications([doses.vitamin]);
    expect(phone.delivered()).toEqual([dueAtNine]);
  });

  test("REM-17: a successful handoff cancels the alarms and reminders the old app left, and new pushes still arrive", async () => {
    const phone = await create("granted");
    phone.schedule({
      alarms: ["1d6f0b52-3c1e-4f0a-9a57-1c2b3d4e5f60", "2e7a1c63-4d2f-4a1b-8b68-2d3c4e5f6a71"],
      notifications: [
        "itsmedtime.7a2d9b5f-3b9c-4b68-8e1d-2a3f4e5d6c7b",
        "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a-next-reminder",
        "consolidated-low-stock",
      ],
    });
    phone.deliver(dueAtEight);
    expect(await phone.notifications.hasOldAppReminders()).toBe(true);
    await phone.notifications.clearOldAppReminders();
    expect(await phone.notifications.hasOldAppReminders()).toBe(false);
    expect(phone.scheduled()).toEqual({ alarms: [], notifications: [] });
    expect(phone.delivered()).toEqual([dueAtEight]);
  });

  test("a notice shows on its own and leaves the reminders where they are", async () => {
    const phone = await create("granted");
    phone.deliver(dueAtEight);
    const notice = { title: "Dose not recorded", body: "This needs a subscription." };
    await phone.notifications.showNotice(notice);
    expect(phone.notices()).toEqual([notice]);
    expect(phone.delivered()).toEqual([dueAtEight]);
  });

  test("REM-17: later launches keep the alarms and reminders the app scheduled itself", async () => {
    const phone = await create("granted");
    await phone.notifications.clearOldAppReminders();
    const own = {
      alarms: ["3f8b2d74-5e3a-4b2c-9c79-3e4d5f6a7b82"],
      notifications: ["capshug-own"],
    };
    phone.schedule(own);
    await phone.notifications.clearOldAppReminders();
    expect(phone.scheduled()).toEqual(own);
  });
}
