import { createLocalOldAppData } from "@quintal/import/device/local";
import { findOldCapshug } from "../import/find.ts";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { AlertKind, PushData, ScheduleInput, Today } from "@capshug/contracts";
import { localPassword } from "@quintal/auth/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { focusManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TabsLayout from "../../app/(tabs)/_layout.tsx";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import ImportRoute from "../../app/import.tsx";
import { oldCapshugPhones } from "../import/fixtures.ts";
import AccountRoute from "../../app/account/index.tsx";
import RemindersRoute from "../../app/account/reminders.tsx";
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

function add(
  client: LocalCapshugClient,
  name: string,
  schedules = [daily(client, ["08:00"])],
  alert: AlertKind = "notification",
) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 10,
    schedules,
    alert,
  });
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
    await expect.element(button("Take Losartana")).toBeVisible();
    expect(notifications.permissionRequests()).toBe(0);
  });
});

describe("REM-7, REM-8 and ONB-5: Critical alerts", () => {
  const { show } = useTestScreen();
  const criticalBuild = { criticalAlerts: "not_asked" } as const;

  test("REM-7: each reminder choice says what it does, in English and Portuguese", async () => {
    await show(addByHand);
    await expect.element(page.getByText("A notification at dose time.")).toBeVisible();
    await button("Critical alert").click();
    await expect.element(page.getByText("Sounds even on silent or in Focus.")).toBeVisible();
    await button("Alarm").click();
    await expect
      .element(page.getByText("Rings like an alarm clock, even on silent."))
      .toBeVisible();
  });

  test("REM-7: the explanation speaks Portuguese", async () => {
    await show(addByHand, { locale: "pt-BR" });
    await button("Alerta crítico").click();
    await expect.element(page.getByText("Toca mesmo no silencioso ou no modo Foco.")).toBeVisible();
  });

  test("ONB-5: saving a Critical medicine asks for critical alerts along with notifications", async () => {
    const { notifications, client } = await show(addByHand, { notifications: criticalBuild });
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Insulina");
    await button("Critical alert").click();
    await button("Add").click();
    await expect.poll(() => notifications.criticalRequests()).toBe(1);
    await expect(notifications.notifications.permission()).resolves.toBe("granted");
    await expect(notifications.notifications.criticalAlerts()).resolves.toBe("on");
    expect(await client.listMedicines()).toEqual([expect.objectContaining({ alert: "critical" })]);
  });

  test("ONB-5: a Notification medicine asks only for notifications", async () => {
    const { notifications } = await show(addByHand, { notifications: criticalBuild });
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Losartana");
    await button("Add").click();
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    expect(notifications.criticalRequests()).toBe(0);
  });

  test("REM-8: the server learns when this phone allows critical alerts", async () => {
    const { client } = await show(
      <>
        <TabsLayout />
        <RemindersRoute />
      </>,
      {
        notifications: { permission: "granted", ...criticalBuild },
        before: (local) => add(local, "Insulina", undefined, "critical"),
      },
    );
    await expect
      .poll(() => client.listDevices())
      .toEqual([expect.objectContaining({ criticalAlertsEnabled: false })]);
    await expect.element(page.getByText("Not asked yet")).toBeVisible();
    await button("Allow critical alerts").click();
    await expect
      .poll(() => client.listDevices())
      .toEqual([expect.objectContaining({ criticalAlertsEnabled: true })]);
    await expect.element(button("Allow critical alerts")).not.toBeInTheDocument();
  });

  test("SET-2: critical alerts turned off read Off and open the device settings, in Portuguese too", async () => {
    const { notifications } = await show(<RemindersRoute />, {
      locale: "pt-BR",
      notifications: { permission: "granted", criticalAlerts: "off" },
      before: (local) => add(local, "Insulina", undefined, "critical"),
    });
    await expect.element(page.getByText("Alertas críticos")).toBeVisible();
    await expect.element(page.getByText("Desativados")).toBeVisible();
    await button("Abrir ajustes do aparelho").click();
    expect(notifications.settingsOpened()).toBe(1);
    expect(notifications.criticalRequests()).toBe(0);
  });

  test("SET-2: no Critical medicine, or a phone that can't have critical alerts, shows no row", async () => {
    await show(<RemindersRoute />, {
      notifications: { permission: "granted", ...criticalBuild },
      before: (local) => add(local, "Losartana"),
    });
    await expect.element(page.getByText("Notifications")).toBeVisible();
    await expect.element(page.getByText("Critical alerts")).not.toBeInTheDocument();
  });

  test("SET-2: a build without critical alerts shows no row even with a Critical medicine", async () => {
    await show(<RemindersRoute />, {
      notifications: { permission: "granted" },
      before: (local) => add(local, "Insulina", undefined, "critical"),
    });
    await expect.element(page.getByText("Notifications")).toBeVisible();
    await expect.element(page.getByText("Critical alerts")).not.toBeInTheDocument();
  });
});

describe("REM-9 and ONB-5: Alarms", () => {
  const { show } = useTestScreen();

  test("ONB-5: saving an Alarm medicine asks once to ring alarms, then for notifications", async () => {
    const { alarms, notifications, client } = await show(addByHand, {
      alarms: { access: "not_asked" },
    });
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Varfarina");
    await button("Alarm").click();
    await button("Add").click();
    await expect.poll(() => alarms.requests()).toBe(1);
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    await expect(alarms.clock.access()).resolves.toBe("allowed");
    expect(await client.listMedicines()).toEqual([expect.objectContaining({ alert: "alarm" })]);
  });

  test("ONB-5: refusing alarms puts the medicine on Notification and says so", async () => {
    const { alarms, client } = await show(addByHand, {
      alarms: { access: "not_asked", answer: "denied" },
    });
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Varfarina");
    await button("Alarm").click();
    await button("Add").click();
    await expect.poll(() => alarms.switched()).toEqual([["Varfarina"]]);
    expect(await client.listMedicines()).toEqual([
      expect.objectContaining({ name: "Varfarina", alert: "notification" }),
    ]);
  });

  test("REM-9: an Alarm medicine that arrives on a phone without alarm access, from an import or another device, becomes a Notification", async () => {
    const { alarms, client } = await show(<RemindersRoute />, {
      notifications: { permission: "granted" },
      alarms: { access: "denied" },
      before: (local) => add(local, "Varfarina", undefined, "alarm"),
    });
    await expect.poll(() => alarms.switched()).toEqual([["Varfarina"]]);
    expect(await client.listMedicines()).toEqual([
      expect.objectContaining({ alert: "notification" }),
    ]);
  });

  test("ONB-5: a Notification medicine never asks to ring alarms", async () => {
    const { alarms, notifications } = await show(addByHand, { alarms: { access: "not_asked" } });
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Losartana");
    await button("Add").click();
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    expect(alarms.requests()).toBe(0);
  });

  test("REM-9: Settings asks to ring alarms and then reads On", async () => {
    const { alarms } = await show(<RemindersRoute />, {
      notifications: { permission: "granted" },
      alarms: { access: "not_asked" },
      before: (local) => add(local, "Varfarina", undefined, "alarm"),
    });
    await expect.element(page.getByText("Alarms", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Not asked yet")).toBeVisible();
    await button("Allow alarms").click();
    await expect.element(button("Allow alarms")).not.toBeInTheDocument();
    await expect.element(page.getByText("On", { exact: true }).last()).toBeVisible();
    expect(alarms.requests()).toBe(1);
  });

  test("REM-9: Settings speaks Portuguese", async () => {
    await show(<RemindersRoute />, {
      locale: "pt-BR",
      notifications: { permission: "granted" },
      alarms: { access: "not_asked" },
      before: (local) => add(local, "Varfarina", undefined, "alarm"),
    });
    await expect.element(page.getByText("Alarmes", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Ainda não pedidos")).toBeVisible();
    await expect.element(button("Permitir alarmes")).toBeVisible();
  });

  test("REM-9: a phone that refused alarms shows no Alarms row", async () => {
    await show(<RemindersRoute />, {
      notifications: { permission: "granted" },
      alarms: { access: "denied" },
      before: (local) => add(local, "Varfarina", undefined, "alarm"),
    });
    await expect.element(page.getByText("Notifications")).toBeVisible();
    await expect.element(page.getByText("Alarms", { exact: true })).not.toBeInTheDocument();
  });

  test("REM-9: no Alarm medicine, or a phone without alarms, shows no row", async () => {
    await show(<RemindersRoute />, {
      notifications: { permission: "granted" },
      alarms: { access: "not_asked" },
      before: (local) => add(local, "Losartana"),
    });
    await expect.element(page.getByText("Notifications")).toBeVisible();
    await expect.element(page.getByText("Alarms", { exact: true })).not.toBeInTheDocument();
  });

  test("REM-9: Android, which has no AlarmKit, shows no row even with an Alarm medicine", async () => {
    await show(<RemindersRoute />, {
      notifications: { permission: "granted" },
      before: (local) => add(local, "Varfarina", undefined, "alarm"),
    });
    await expect.element(page.getByText("Notifications")).toBeVisible();
    await expect.element(page.getByText("Alarms", { exact: true })).not.toBeInTheDocument();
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
          "Capshug can't remind you to take your medicines. Allow notifications in your device's settings.",
        ),
      )
      .toBeVisible();
    await button("Open device settings").click();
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
    await expect.element(button("Abrir ajustes do aparelho")).toBeVisible();
  });

  test("stays away when notifications are on", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "granted" },
      before: (client) => add(client, "Losartana"),
    });
    await expect.element(button("Take Losartana")).toBeVisible();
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

describe("SET-2 and SET-3: Reminders in Settings", () => {
  const { show } = useTestScreen();

  test("SET-2: notifications not asked yet turn on from Settings", async () => {
    const { notifications } = await show(<RemindersRoute />);
    await expect.element(page.getByText("Not asked yet")).toBeVisible();
    await button("Turn on notifications").click();
    await expect.element(page.getByText("On", { exact: true })).toBeVisible();
    expect(notifications.permissionRequests()).toBe(1);
    await expect.element(button("Turn on notifications")).not.toBeInTheDocument();
  });

  test("SET-2: notifications turned off read Off and open Settings, in Portuguese too", async () => {
    const { notifications } = await show(<RemindersRoute />, {
      locale: "pt-BR",
      notifications: { permission: "denied" },
    });
    await expect.element(page.getByText("Desativadas")).toBeVisible();
    await button("Abrir ajustes do aparelho").click();
    expect(notifications.settingsOpened()).toBe(1);
    expect(notifications.permissionRequests()).toBe(0);
  });

  test("SET-3: low-stock alerts start on and turn off, even after the subscription ended", async () => {
    const { client } = await show(<RemindersRoute />, { subscribed: false });
    const lowStock = page.getByRole("switch", { name: "Low-stock alerts" });
    await expect.element(lowStock).toBeChecked();
    await lowStock.click();
    await expect.element(lowStock).not.toBeChecked();
    await expect
      .poll(() => client.reminderPreferences())
      .toEqual({ lowStockAlerts: false, progressNotifications: true });
    expect(routerNavigations()).toEqual([]);
  });

  test("SET-3: a change that doesn't save says so and keeps the switch as it was", async () => {
    const { client } = await show(<RemindersRoute />, {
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
    expect(await client.reminderPreferences()).toEqual({
      lowStockAlerts: true,
      progressNotifications: true,
    });
  });

  test("RHY-5: Progress notifications switch off and stay off after reopening", async () => {
    const { client } = await show(<RemindersRoute />);
    const progress = page.getByRole("switch", { name: "Progress notifications" });
    await expect.element(progress).toBeChecked();
    await progress.click();
    await expect.element(progress).not.toBeChecked();
    await expect
      .poll(() => client.reminderPreferences())
      .toEqual({ lowStockAlerts: true, progressNotifications: false });
    await expect.element(page.getByRole("switch", { name: "Low-stock alerts" })).toBeChecked();
  });

  test("RHY-5: Progress notifications that don't save say so in Portuguese and keep the switch", async () => {
    await show(<RemindersRoute />, {
      locale: "pt-BR",
      before: async (local) =>
        local.failNext("updateReminderPreferences", new Error("connection reset")),
    });
    const progress = page.getByRole("switch", { name: "Notificações de progresso" });
    await progress.click();
    await expect
      .element(page.getByText("As notificações de progresso não mudaram. Tente de novo."))
      .toBeVisible();
    await expect.element(progress).toBeChecked();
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
        <RemindersRoute />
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

describe("REM-17: what the old app left scheduled", () => {
  const { show } = useTestScreen();

  const leftByOldApp = {
    alarms: ["1d6f0b52-3c1e-4f0a-9a57-1c2b3d4e5f60"],
    notifications: ["itsmedtime.7a2d9b5f-3b9c-4b68-8e1d-2a3f4e5d6c7b"],
  };

  test("opening Today before import preserves the old app's reminders", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <TodayRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
      },
    );
    await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toEqual([]);
  });
  test("Today offers a way back after Not now", async () => {
    await show(
      <>
        <TabsLayout />
        <ImportRoute />
        <TodayRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
        oldApp: oldCapshugPhones.everyday,
      },
    );
    await button("Not now").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    await button("Bring in your medicines").click();
    await expect.poll(routerNavigations).toEqual(["/", "/import"]);
  });

  test("Not now and signing out leave the unclaimed reminders alone", async () => {
    const { client, notifications } = await show(
      <>
        <TabsLayout />
        <ImportRoute />
        <TodayRoute />
        <AccountRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
        oldApp: oldCapshugPhones.everyday,
      },
    );
    await button("Not now").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toEqual([]);
    await button("Sign out").click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    await expect.poll(() => client.session()).toBeNull();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
  });

  test("signing out during registration prevents a late switch and removes the device last", async () => {
    const { client, notifications } = await show(
      <>
        <TabsLayout />
        <TodayRoute />
        <AccountRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
        before: (local) => add(local, "Mira"),
      },
    );
    const finish = client.holdNext("registerDevice");
    const registering = vi.spyOn(client, "registerDevice");
    const remove = vi.spyOn(client, "removeDevice");
    await button("Replace reminders").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Replace reminders" }).click();
    await expect.poll(() => registering.mock.calls.length).toBe(1);
    await button("Sign out").click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    try {
      expect(remove).not.toHaveBeenCalled();
    } finally {
      finish();
    }
    await expect.poll(() => client.session()).toBeNull();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    await client.signIn({ email: "you@example.com", password: localPassword });
    expect(await client.listDevices()).toEqual([]);
  });

  test("an import on another phone cannot silently replace this phone's reminders", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <TodayRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
        before: async (local) => {
          const other = await findOldCapshug(
            createLocalOldAppData(oldCapshugPhones.everyday).data,
            {
              now: at(8, 0),
              timeZone,
              currency: "BRL",
              unnamed: "Unnamed medicine",
              newId: local.newId,
            },
          );
          if (other.kind !== "ready") throw new Error("Expected a phone with medicines");
          await local.importLegacyData(other.payload);
        },
      },
    );
    await expect.element(button("Replace reminders")).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toEqual([]);
  });

  test("an incomplete move leaves reminders in place for the medicines still on this phone", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <ImportRoute />
        <TodayRoute />
      </>,
      {
        oldApp: oldCapshugPhones.skippedMove,
        notifications: { leftByOldApp, permission: "granted" },
      },
    );
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await expect.element(button("Replace reminders")).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toEqual([]);
  });

  test("a retry replaces the old reminders only after this phone registers", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <ImportRoute />
        <TodayRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
        oldApp: oldCapshugPhones.everyday,
      },
    );
    client.failNext("importLegacyData", new TypeError("offline"));
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines didn't come in")).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    client.failNext("registerDevice", new TypeError("registration failed"));
    await button("Try again").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await expect.element(button("Try again")).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toEqual([]);
    await button("Try again").click();
    await expect.poll(() => notifications.scheduled()).toEqual({ alarms: [], notifications: [] });
    expect(await client.listDevices()).toHaveLength(1);
    appReturns();
    await expect
      .element(page.getByText("Reminders from before the update"))
      .not.toBeInTheDocument();
    expect(await client.listDevices()).toHaveLength(1);
  });

  test("revoking permission while registration is in flight preserves the old schedule", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <TodayRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "granted" },
        before: (local) => add(local, "Mira"),
      },
    );
    const release = client.holdNext("registerDevice");
    const registering = vi.spyOn(client, "registerDevice");
    await button("Replace reminders").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Replace reminders" }).click();
    await expect.poll(() => registering.mock.calls.length).toBe(1);
    notifications.setPermission("denied");
    release();
    await expect.poll(() => client.listDevices()).toHaveLength(1);
    appReturns();
    await expect.element(button("Open device settings")).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
  });

  test("denying notifications keeps the old reminders until permission returns", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <ImportRoute />
        <TodayRoute />
      </>,
      {
        notifications: { leftByOldApp, permission: "denied" },
        oldApp: oldCapshugPhones.everyday,
      },
    );
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await expect.element(button("Open device settings")).toBeVisible();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toHaveLength(0);
    notifications.setPermission("granted");
    appReturns();
    await expect.poll(() => notifications.scheduled()).toEqual({ alarms: [], notifications: [] });
    expect(await client.listDevices()).toHaveLength(1);
  });

  test("starting fresh in Portuguese needs confirmation and cancellation preserves the old reminders", async () => {
    const { notifications, client } = await show(
      <>
        <TabsLayout />
        <TodayRoute />
      </>,
      {
        locale: "pt-BR",
        notifications: { leftByOldApp, permission: "granted" },
        before: (local) => add(local, "Mira"),
      },
    );
    await button("Substituir lembretes").click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    expect(notifications.scheduled()).toEqual(leftByOldApp);
    expect(await client.listDevices()).toEqual([]);
    await button("Substituir lembretes").click();
    await dialog.getByRole("button", { name: "Substituir lembretes" }).click();
    await expect.poll(() => notifications.scheduled()).toEqual({ alarms: [], notifications: [] });
    expect(await client.listDevices()).toHaveLength(1);
  });
});

describe("REM-5 and REM-6: acting on a reminder", () => {
  const { show } = useTestScreen();

  async function dueAtEight(locale: "en" | "pt-BR" = "en") {
    const ids = { losartana: "", metformina: "" };
    const shown = await show(<TodayRoute />, {
      locale,
      timeZone: () => timeZone,
      notifications: { permission: "granted" },
      before: async (client) => {
        ids.losartana = (await add(client, "Losartana")).id;
        ids.metformina = (await add(client, "Metformina")).id;
        vi.setSystemTime(at(8, 5));
      },
    });
    const dueNow = locale === "en" ? "Due now" : "Na hora de tomar";
    await expect.element(page.getByRole("heading", { name: dueNow })).toBeVisible();
    const day = await shown.client.day(today);
    return {
      ...shown,
      ids,
      reminder: reminderFor(day, ids.losartana),
      other: reminderFor(day, ids.metformina),
    };
  }

  test.each(["en", "pt-BR"] as const)(
    "REM-5: at review time leave the whole group untouched (%s)",
    async (locale) => {
      const { client, notifications, reminder, other, ids } = await dueAtEight(locale);
      if (reminder.kind !== "doses_due" || other.kind !== "doses_due")
        throw new Error("Expected morning reminders");
      const group = {
        ...reminder,
        doses: [...reminder.doses, ...other.doses],
        reviewAt: at(15, 12).toISOString(),
      };
      vi.setSystemTime(at(15, 12));
      await notifications.respond("take", group);
      expect((await client.day(today)).done).toEqual([]);
      expect(notifications.notices()).toEqual([
        locale === "en"
          ? { title: "Dose not recorded", body: "Open Capshug to check the time." }
          : { title: "Dose não registrada", body: "Abra o Capshug para conferir o horário." },
      ]);
      await notifications.respond("snooze-5", group);
      await expect
        .poll(() => doseOf(client, ids.losartana))
        .toMatchObject({ snoozedUntil: aroundMinute(15, 17) });
    },
  );

  test("REM-5: Mark as taken records the dose and Today shows it taken", async () => {
    const { client, notifications, reminder, ids } = await dueAtEight();
    notifications.deliver(reminder);
    await notifications.respond("take", reminder);
    await expect.poll(() => doseOf(client, ids.losartana)).toMatchObject({ status: "taken" });
    await expect.element(button("Take Losartana")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Take Metformina" })).toBeVisible();
    expect(notifications.delivered()).toEqual([]);
  });

  test("SUB-12: Mark as taken after the subscription ended records nothing and says why", async () => {
    const { client, notifications, reminder, ids, reported } = await dueAtEight();
    client.lapse();
    notifications.deliver(reminder);
    await notifications.respond("take", reminder);
    await expect
      .poll(() => notifications.notices())
      .toEqual([
        {
          title: "Dose not recorded",
          body: "This needs a subscription. Open Capshug to subscribe.",
        },
      ]);
    expect(routerNavigations()).toEqual(["/subscribe"]);
    expect(await doseOf(client, ids.losartana)).toMatchObject({ status: "pending" });
    expect(reported()).toEqual([]);
  });

  test("SUB-12: Snooze after the subscription ended says in Portuguese that it wasn't snoozed", async () => {
    const { client, notifications, reminder, ids } = await dueAtEight("pt-BR");
    client.lapse();
    notifications.deliver(reminder);
    await notifications.respond("snooze-5", reminder);
    await expect
      .poll(() => notifications.notices())
      .toEqual([
        {
          title: "Lembrete não adiado",
          body: "É preciso ter uma assinatura. Abra o Capshug para assinar.",
        },
      ]);
    expect(await doseOf(client, ids.losartana)).toMatchObject({ snoozedUntil: null });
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

  test("REM-10: a dose recorded outside the app while Today is open, by the alarm's ✓, a widget, Siri or another phone, shows taken without leaving the app", async () => {
    const { client, notifications, reminder } = await dueAtEight();
    if (reminder.kind !== "doses_due") throw new Error("Expected a dose reminder.");
    await client.takeDoses({ doses: reminder.doses, takenAt: at(8, 5).toISOString() });
    await notifications.silentPush({
      kind: "doses_resolved",
      doseIds: reminder.doses.map(({ id }) => id),
    });
    await expect.element(button("Take Losartana")).not.toBeInTheDocument();
    await expect.element(button("Take Metformina")).toBeVisible();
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
        { id: "take", label: "Marcar como tomada" },
        { id: "snooze-5", label: "Adiar 5 min" },
        { id: "snooze-15", label: "Adiar 15 min" },
      ]);
    expect(portuguese.notifications.categories("dose_use")).toEqual([
      { id: "take", label: "Marcar como usada" },
      { id: "snooze-5", label: "Adiar 5 min" },
      { id: "snooze-15", label: "Adiar 15 min" },
    ]);
    expect(portuguese.notifications.categories("dose_inject")?.[0]).toEqual({
      id: "take",
      label: "Marcar como aplicada",
    });
    expect(portuguese.notifications.channel()).toBe("Lembretes");
  });
});
