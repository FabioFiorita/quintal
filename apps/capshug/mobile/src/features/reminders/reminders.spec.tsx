import type { LocalCapshugClient } from "@capshug/client/local";
import type { PushData, ScheduleInput, Today } from "@capshug/contracts";
import { localPassword } from "@quintal/auth/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { focusManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TabsLayout from "../../app/(tabs)/_layout.tsx";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import AccountRoute from "../../app/account/index.tsx";
import ManualRoute from "../../app/medicines/add/manual.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";

const addByHand = (
  <AddMedicineFlow>
    <ManualRoute />
  </AddMedicineFlow>
);

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = "2026-12-04";
const button = (name: string) => page.getByRole("button", { name, exact: true });

function at(hours: number, minutes = 0) {
  return new Date(2026, 11, 4, hours, minutes);
}

function daily(client: LocalCapshugClient, times: string[]): ScheduleInput {
  return {
    id: client.newId(),
    kind: "times",
    startsOn: today,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

function add(client: LocalCapshugClient, name: string, schedules = [daily(client, ["08:00"])]) {
  return client.createMedicine({ id: client.newId(), name, form: "pill", stock: 10, schedules });
}

function asNeeded(client: LocalCapshugClient): ScheduleInput[] {
  return [{ id: client.newId(), kind: "as_needed", startsOn: today }];
}

function reminderFor(day: Today, medicineId: string): PushData {
  const [group] = day.groups;
  if (!group) throw new Error("Nothing is due.");
  const doses = group.doses.filter((dose) => dose.medicineId === medicineId);
  return {
    kind: "doses_due",
    dueAt: group.dueAt,
    doses: doses.map(({ id, version }) => ({ id, version })),
  };
}

async function doseOf(client: LocalCapshugClient, medicineId: string) {
  const day = await client.day(today);
  return [...day.groups.flatMap(({ doses }) => doses), ...day.done].find(
    (dose) => dose.medicineId === medicineId,
  );
}

function aroundMinute(hours: number, minutes: number) {
  return expect.stringMatching(new RegExp(`^${at(hours, minutes).toISOString().slice(0, 16)}`));
}

function appReturns() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(0, 30));
});

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

describe("ONB-4: asking for notifications when the first reminder needs them", () => {
  const { show } = useTestScreen();

  test("Today and adding a medicine ask nothing until a scheduled medicine is saved", async () => {
    const { notifications, client } = await show(addByHand);
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Losartana");
    expect(notifications.permissionRequests()).toBe(0);
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    await expect(notifications.notifications.permission()).resolves.toBe("granted");
    expect(await client.listMedicines()).toHaveLength(1);
  });

  test("a medicine taken only as needed asks nothing", async () => {
    const { notifications } = await show(addByHand);
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Dipirona");
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(notifications.permissionRequests()).toBe(0);
  });

  test("a phone that already answered isn't asked again", async () => {
    const { notifications } = await show(addByHand, {
      notifications: { permission: "denied" },
    });
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Losartana");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(notifications.permissionRequests()).toBe(0);
  });

  test("opening Today with scheduled medicines asks nothing", async () => {
    const { notifications } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: (client) => add(client, "Losartana"),
    });
    await expect.element(page.getByText("1 dose left today")).toBeVisible();
    expect(notifications.permissionRequests()).toBe(0);
  });
});

describe("ONB-6: Today explains blocked reminders", () => {
  const { show } = useTestScreen();

  test("says reminders are off and opens Settings, then goes away once they're allowed", async () => {
    const { notifications } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "denied" },
      before: (client) => add(client, "Losartana"),
    });
    await expect.element(page.getByText("Reminders are off")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Capshug can't remind you to take your medicines. Allow notifications in Settings.",
        ),
      )
      .toBeVisible();
    await button("Open Settings").click();
    expect(notifications.settingsOpened()).toBe(1);
    notifications.setPermission("granted");
    appReturns();
    await expect.element(page.getByText("Reminders are off")).not.toBeInTheDocument();
  });

  test("speaks Portuguese", async () => {
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      notifications: { permission: "denied" },
      before: (client) => add(client, "Losartana"),
    });
    await expect.element(page.getByText("Lembretes desligados")).toBeVisible();
    await expect.element(button("Abrir Ajustes")).toBeVisible();
  });

  test("stays away when notifications are on", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "granted" },
      before: (client) => add(client, "Losartana"),
    });
    await expect.element(page.getByText("1 dose left today")).toBeVisible();
    await expect.element(page.getByText("Reminders are off")).not.toBeInTheDocument();
  });

  test("stays away when nothing is scheduled", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "denied" },
      before: (client) => add(client, "Dipirona", asNeeded(client)),
    });
    await expect.element(page.getByText("Nothing to take today")).toBeVisible();
    await expect.element(page.getByText("Reminders are off")).not.toBeInTheDocument();
  });

  test("SUB-12: still shows after the subscription ended, since reminders keep coming for 30 days", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "denied" },
      before: async (client) => {
        await add(client, "Losartana");
        client.lapse();
      },
    });
    await expect.element(page.getByText("Your subscription ended")).toBeVisible();
    await expect.element(page.getByText("Reminders are off")).toBeVisible();
  });
});

describe("SET-2 and SET-3: Reminders in Account", () => {
  const { show } = useTestScreen();

  test("SET-2: notifications not asked yet turn on from Account", async () => {
    const { notifications } = await show(<AccountRoute />);
    await expect.element(page.getByRole("heading", { name: "Reminders" })).toBeVisible();
    await expect.element(page.getByText("Not asked yet")).toBeVisible();
    await button("Turn on notifications").click();
    await expect.element(page.getByText("On", { exact: true })).toBeVisible();
    expect(notifications.permissionRequests()).toBe(1);
    await expect.element(button("Turn on notifications")).not.toBeInTheDocument();
  });

  test("SET-2: notifications turned off read Off and open Settings, in Portuguese too", async () => {
    const { notifications } = await show(<AccountRoute />, {
      locale: "pt-BR",
      notifications: { permission: "denied" },
    });
    await expect.element(page.getByText("Desativadas")).toBeVisible();
    await button("Abrir Ajustes").click();
    expect(notifications.settingsOpened()).toBe(1);
    expect(notifications.permissionRequests()).toBe(0);
  });

  test("SET-3: low-stock alerts start on and turn off, even after the subscription ended", async () => {
    const { client } = await show(<AccountRoute />, { subscribed: false });
    const lowStock = page.getByRole("switch", { name: "Low-stock alerts" });
    await expect.element(lowStock).toBeChecked();
    await lowStock.click();
    await expect.element(lowStock).not.toBeChecked();
    await expect.poll(() => client.reminderPreferences()).toEqual({ lowStockAlerts: false });
    expect(routerNavigations()).toEqual([]);
  });

  test("SET-3: a change that doesn't save says so and keeps the switch as it was", async () => {
    const { client } = await show(<AccountRoute />, {
      locale: "pt-BR",
      before: async (local) =>
        local.failNext("updateReminderPreferences", new Error("connection reset")),
    });
    const lowStock = page.getByRole("switch", { name: "Alertas de estoque baixo" });
    await expect.element(lowStock).toBeChecked();
    await lowStock.click();
    await expect
      .element(page.getByText("Os alertas de estoque baixo não mudaram. Tente de novo."))
      .toBeVisible();
    await expect.element(lowStock).toBeChecked();
    expect(await client.reminderPreferences()).toEqual({ lowStockAlerts: true });
  });
});

describe("REM-2 and ACC-5: this phone gets reminders while signed in", () => {
  const { show } = useTestScreen();

  test("REM-2: a signed-in phone that allows notifications registers once, in its language", async () => {
    const { client } = await show(<TabsLayout />, {
      locale: "pt-BR",
      notifications: { permission: "granted" },
    });
    await expect
      .poll(() => client.listDevices())
      .toEqual([
        expect.objectContaining({
          platform: "ios",
          language: "pt-BR",
          criticalAlertsEnabled: false,
          reminderVerbs: ["take", "use", "apply", "inject"],
        }),
      ]);
  });

  test("REM-2: a phone that hasn't allowed notifications registers nothing until it does", async () => {
    const { client, notifications } = await show(
      <>
        <TabsLayout />
        <AccountRoute />
      </>,
    );
    await expect.element(page.getByText("Not asked yet")).toBeVisible();
    expect(await client.listDevices()).toEqual([]);
    await button("Turn on notifications").click();
    await expect.poll(() => client.listDevices()).toHaveLength(1);
    expect(notifications.permissionRequests()).toBe(1);
  });

  test("ACC-5: signing out removes this phone, so it stops getting reminders", async () => {
    const { client } = await show(
      <>
        <TabsLayout />
        <AccountRoute />
      </>,
      { notifications: { permission: "granted" } },
    );
    await expect.poll(() => client.listDevices()).toHaveLength(1);
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    await expect.poll(() => client.session()).toBeNull();
    await client.signIn({ email: "you@example.com", password: localPassword });
    expect(await client.listDevices()).toEqual([]);
  });
});

describe("REM-5 and REM-6: acting on a reminder", () => {
  const { show } = useTestScreen();

  async function dueAtEight() {
    const ids = { losartana: "", metformina: "" };
    const shown = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "granted" },
      before: async (client) => {
        ids.losartana = (await add(client, "Losartana")).id;
        ids.metformina = (await add(client, "Metformina")).id;
        vi.setSystemTime(at(8, 5));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Due now" })).toBeVisible();
    const day = await shown.client.day(today);
    return {
      ...shown,
      ids,
      reminder: reminderFor(day, ids.losartana),
      other: reminderFor(day, ids.metformina),
    };
  }

  test("REM-5: Mark as taken records the dose and Today shows it taken", async () => {
    const { client, notifications, reminder, ids } = await dueAtEight();
    notifications.deliver(reminder);
    await notifications.respond("take", reminder);
    await expect.poll(() => doseOf(client, ids.losartana)).toMatchObject({ status: "taken" });
    await expect
      .element(page.getByRole("button", { name: "Take Losartana" }))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Take Metformina" })).toBeVisible();
    expect(notifications.delivered()).toEqual([]);
  });

  test("SUB-12: Mark as taken after the subscription ended records nothing and opens the paywall", async () => {
    const { client, notifications, reminder, ids, reported } = await dueAtEight();
    client.lapse();
    notifications.deliver(reminder);
    await notifications.respond("take", reminder);
    await expect.poll(routerNavigations).toEqual(["/subscribe"]);
    expect(await doseOf(client, ids.losartana)).toMatchObject({ status: "pending" });
    expect(reported()).toEqual([]);
  });

  test("REM-5: Snooze 5 min and Snooze 15 min bring the reminder back later", async () => {
    const { client, notifications, reminder, other, ids } = await dueAtEight();
    await notifications.respond("snooze-5", reminder);
    await expect
      .poll(() => doseOf(client, ids.losartana))
      .toMatchObject({ status: "pending", snoozedUntil: aroundMinute(8, 10) });
    await notifications.respond("snooze-15", other);
    await expect
      .poll(() => doseOf(client, ids.metformina))
      .toMatchObject({ snoozedUntil: aroundMinute(8, 20) });
  });

  test("REM-6: a dose taken on another phone clears its reminder here and leaves the others", async () => {
    const { notifications, reminder, other } = await dueAtEight();
    notifications.deliver(reminder);
    notifications.deliver(other);
    if (reminder.kind !== "doses_due") throw new Error("Expected a dose reminder.");
    await notifications.silentPush({
      kind: "doses_resolved",
      doseIds: reminder.doses.map(({ id }) => id),
    });
    await expect.poll(() => notifications.delivered().map(({ data }) => data)).toEqual([other]);
  });

  test("REM-5: the reminder's buttons read in English on an English phone", async () => {
    const english = await show(<TodayRoute />, { timeZone: () => timeZone });
    await expect
      .poll(() => english.notifications.categories("dose"))
      .toEqual([
        { id: "take", label: "Mark as taken" },
        { id: "snooze-5", label: "Snooze 5 min" },
        { id: "snooze-15", label: "Snooze 15 min" },
      ]);
    expect(english.notifications.categories("dose_use")).toEqual([
      { id: "take", label: "Mark as used" },
      { id: "snooze-5", label: "Snooze 5 min" },
      { id: "snooze-15", label: "Snooze 15 min" },
    ]);
    expect(english.notifications.categories("dose_apply")?.[0]).toEqual({
      id: "take",
      label: "Mark as applied",
    });
    expect(english.notifications.categories("dose_inject")?.[0]).toEqual({
      id: "take",
      label: "Mark as injected",
    });
    expect(english.notifications.channel()).toBe("Reminders");
  });

  test("REM-5: the reminder's buttons read in Portuguese on a Portuguese phone", async () => {
    const portuguese = await show(<TodayRoute />, { locale: "pt-BR", timeZone: () => timeZone });
    await expect
      .poll(() => portuguese.notifications.categories("dose"))
      .toEqual([
        { id: "take", label: "Marcar como tomado" },
        { id: "snooze-5", label: "Adiar 5 min" },
        { id: "snooze-15", label: "Adiar 15 min" },
      ]);
    expect(portuguese.notifications.categories("dose_use")).toEqual([
      { id: "take", label: "Marcar como usado" },
      { id: "snooze-5", label: "Adiar 5 min" },
      { id: "snooze-15", label: "Adiar 15 min" },
    ]);
    expect(portuguese.notifications.categories("dose_inject")?.[0]).toEqual({
      id: "take",
      label: "Marcar como aplicado",
    });
    expect(portuguese.notifications.channel()).toBe("Lembretes");
  });
});
