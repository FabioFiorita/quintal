import {
  changeNameMutationOptions,
  sessionQueryOptions,
  signOutMutationOptions,
  updateMedicineMutationOptions,
  updateReminderPreferencesMutationOptions,
  takeDosesMutationOptions,
  type CapshugClient,
} from "@capshug/client";
import { createLocalCapshugClient } from "@capshug/client/local";
import type { WidgetSnapshot } from "@capshug/contracts";
import { keepWidgetsCurrent } from "@quintal/apple";
import { createLocalWidgetShelf } from "@quintal/apple/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { doseWidgetSource } from "./source.ts";

const server = "https://capshug.example";

function setUp() {
  let made = 0;
  const client = createLocalCapshugClient({
    now: () => "2026-12-04T10:00:00.000Z",
    timeZone: () => "America/Sao_Paulo",
    newId: () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`,
  });
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const widgets = createLocalWidgetShelf();
  const errors = createLocalErrorReporting(errorContextSchema);
  let returnToApp = () => {};
  const keeping = keepWidgetsCurrent({
    ...doseWidgetSource({
      client,
      queryClient,
      server,
      ready: Promise.resolve(),
      reporting: errors.reporting,
    }),
    shelf: widgets.shelf,
    appReturns(onReturn) {
      returnToApp = onReturn;
      return () => {};
    },
  });
  return { client, queryClient, widgets, errors, keeping, returnToApp: () => returnToApp() };
}

function addMedicine(client: CapshugClient) {
  return client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-12-04",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  });
}

function savedDoses(widgets: ReturnType<typeof createLocalWidgetShelf>) {
  const saved = widgets.saved();
  return (saved?.snapshot as WidgetSnapshot | undefined)?.doses.map(({ localDue }) => localDue);
}

test("SYS-1: the widget gets the server and the doses at launch, again when the app returns, and after each change", async () => {
  const { client, queryClient, widgets, errors, keeping, returnToApp } = setUp();
  await vi.waitFor(() => expect(widgets.reloads()).toBe(1));
  expect(widgets.saved()).toEqual({
    server,
    snapshot: { timeZone: null, doses: [], medicines: [], subscriptionRequired: false },
  });

  await addMedicine(client);
  returnToApp();
  await vi.waitFor(() =>
    expect(savedDoses(widgets)).toEqual(["2026-12-04T08:00", "2026-12-05T08:00"]),
  );

  const [next] = (widgets.saved()?.snapshot as WidgetSnapshot | undefined)?.doses ?? [];
  if (!next) throw new Error("The widget got no dose.");
  await new MutationObserver(queryClient, takeDosesMutationOptions(client)).mutate({
    doses: [{ id: next.id, version: next.version }],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  await vi.waitFor(() => expect(savedDoses(widgets)).toEqual(["2026-12-05T08:00"]));
  expect(errors.read()).toEqual([]);
  keeping.stop();
});

test("SYS-1: signing out takes the doses off the widget", async () => {
  const { client, queryClient, widgets, keeping } = setUp();
  await addMedicine(client);
  await keeping.refresh();
  expect(savedDoses(widgets)).toHaveLength(2);
  await new MutationObserver(queryClient, signOutMutationOptions(client)).mutate();
  await vi.waitFor(() => expect(widgets.saved()).toBeNull());
  keeping.stop();
});

test("SYS-1: profile and preference changes skip widgetSnapshot, but a medicine edit refreshes it", async () => {
  const { client, queryClient, keeping } = setUp();
  await addMedicine(client);
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await keeping.refresh();
  const [medicine] = await client.listMedicines();
  if (!medicine) throw new Error("Expected a medicine.");
  const fetch = vi.spyOn(client, "widgetSnapshot");
  await new MutationObserver(queryClient, changeNameMutationOptions(client)).mutate({
    name: "Ana",
  });
  await new MutationObserver(queryClient, updateReminderPreferencesMutationOptions(client)).mutate({
    lowStockAlerts: false,
  });
  expect(fetch).not.toHaveBeenCalled();
  await new MutationObserver(queryClient, updateMedicineMutationOptions(client)).mutate({
    medicineId: medicine.id,
    changes: { version: medicine.version, name: "New name" },
  });
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  keeping.stop();
});
