import { CapshugApiError, takeDosesMutationOptions } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { DoseVersions, PushData } from "@capshug/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = "2026-12-04";
const button = (name: string) => page.getByRole("button", { name, exact: true });

function at(hours: number, minutes = 0) {
  return new Date(2026, 11, 4, hours, minutes);
}

function add(client: LocalCapshugClient, name: string, time: string) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 10,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: today,
        times: [{ time, amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  });
}

async function reminderFor(client: LocalCapshugClient, medicineId: string): Promise<PushData> {
  const [group] = (await client.day(today)).groups;
  const doses = group?.doses.filter((dose) => dose.medicineId === medicineId) ?? [];
  return {
    kind: "doses_due",
    dueAt: group?.dueAt ?? "",
    doses: doses.map(({ id, version }) => ({ id, version })),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(0, 30));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PLT-8: doses taken in analytics", () => {
  const { show } = useTestScreen();

  test("each dose taken from Today or a reminder records only whether it was on time or late", async () => {
    let metformina = "";
    const { client, analytics, notifications } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      notifications: { permission: "granted" },
      before: async (client) => {
        await add(client, "Losartana", "08:00");
        metformina = (await add(client, "Metformina", "08:00")).id;
        await add(client, "Atenolol", "10:00");
        vi.setSystemTime(at(8, 5));
      },
    });
    const dosesTaken = () => analytics.read().filter(({ event }) => event === "dose_taken");

    await button("Take Losartana").click();
    await expect.poll(dosesTaken).toHaveLength(1);

    vi.setSystemTime(at(8, 45));
    await notifications.respond("take", await reminderFor(client, metformina));
    await expect.poll(dosesTaken).toHaveLength(2);

    await button("Take Atenolol").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Take now" }).click();
    await expect.poll(dosesTaken).toHaveLength(3);

    expect(dosesTaken()).toEqual([
      { event: "dose_taken", properties: { timing: "on_time" } },
      { event: "dose_taken", properties: { timing: "late" } },
      { event: "dose_taken", properties: { timing: "on_time" } },
    ]);
    expect((await client.day(today)).done.map(({ timing }) => timing)).toEqual([
      "on_time",
      "late",
      "early",
    ]);
  });
});

function SendKeptDose({ dose }: { dose: () => DoseVersions["doses"][number] }) {
  const queryClient = useQueryClient();
  function send() {
    const mutations = queryClient.getMutationCache();
    const { mutationKey } = takeDosesMutationOptions({} as LocalCapshugClient);
    const kept = mutations.build(
      queryClient,
      { mutationKey },
      {
        context: undefined,
        data: undefined,
        error: null,
        failureCount: 0,
        failureReason: null,
        isPaused: true,
        status: "pending",
        variables: {
          doses: [{ id: dose().id, version: dose().version }],
          takenAt: at(8).toISOString(),
        },
        submittedAt: 0,
      },
    );
    kept.continue().catch(() => undefined);
  }
  return (
    <button type="button" onClick={send}>
      Send kept dose
    </button>
  );
}

describe("PLT-14: a taken dose the server refuses", () => {
  const { show } = useTestScreen();
  const alerts = () => page.getByRole("alertdialog");

  async function showRefusing() {
    let dose: DoseVersions["doses"][number] | undefined;
    await show(
      <>
        <TodayRoute />
        <SendKeptDose dose={() => dose!} />
      </>,
      {
        timeZone: () => timeZone,
        before: async (client) => {
          await add(client, "Losartana", "08:00");
          [dose] = (await client.day(today)).groups.flatMap(({ doses }) => doses);
          client.failNext("takeDoses", new CapshugApiError(404, { error: "dose_not_found" }));
          vi.setSystemTime(at(8, 5));
        },
      },
    );
    await expect.element(button("Take Losartana")).toBeVisible();
  }

  test("says so when the dose was kept from before the app closed", async () => {
    await showRefusing();
    await button("Send kept dose").click();
    await expect.element(alerts()).toHaveAccessibleName(/^A dose you marked as taken wasn't saved/);
  });

  test("shows only the screen's own message when the app stayed open", async () => {
    await showRefusing();
    await button("Take Losartana").click();
    await expect.element(alerts()).toHaveAccessibleName("This dose is no longer on today's list.");
    expect(alerts().elements()).toHaveLength(1);
  });
});
