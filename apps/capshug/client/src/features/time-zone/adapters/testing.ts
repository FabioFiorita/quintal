import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import { dayQueryOptions } from "../../doses/day.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import { daily, rejectsWith, saoPaulo, sequentialIds } from "../../medicines/adapters/testing.ts";

const lisbon = "Europe/Lisbon";

export function testCapshugTimeZone(
  name: string,
  freshClient: (sources: CapshugClientSources) => CapshugClient | Promise<CapshugClient>,
) {
  describe(name, () => {
    const phone = { now: "2026-12-03T10:00:00.000Z", timeZone: saoPaulo };
    let client: CapshugClient;

    beforeEach(async () => {
      phone.now = "2026-12-03T10:00:00.000Z";
      phone.timeZone = saoPaulo;
      client = await freshClient({
        now: () => phone.now,
        newId: sequentialIds(),
        timeZone: () => phone.timeZone,
      });
      await client.createMedicine({
        id: client.newId(),
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), ["08:00"], "2026-12-03")],
      });
      phone.now = "2026-12-04T10:00:00.000Z";
    });

    test("SCH-15: the phone's new zone moves the next 08:00 dose to 08:00 there", async () => {
      expect(await client.followTimeZone({ timeZone: lisbon })).toEqual({ timeZone: lisbon });
      const day = await client.day("2026-12-05");
      expect(day.timeZone).toBe(lisbon);
      expect(day.groups.map(({ dueAt, time }) => [dueAt, time])).toEqual([
        ["2026-12-05T08:00:00.000Z", "08:00"],
      ]);
    });

    test("a zone that isn't a real time zone is refused", async () => {
      await rejectsWith(
        client.followTimeZone({ timeZone: "Mars/Olympus_Mons" }),
        400,
        "invalid_input",
      );
      expect((await client.day("2026-12-04")).timeZone).toBe(saoPaulo);
    });

    test("SCH-15: Today tells the server when the phone's zone differs, and shows the day in the new zone", async () => {
      const queryClient = new QueryClient();
      expect((await queryClient.fetchQuery(dayQueryOptions(client, "2026-12-05"))).timeZone).toBe(
        saoPaulo,
      );
      phone.timeZone = lisbon;
      const day = await queryClient.fetchQuery({
        ...dayQueryOptions(client, "2026-12-05"),
        staleTime: 0,
      });
      expect(day.timeZone).toBe(lisbon);
      expect(day.groups.map(({ dueAt }) => dueAt)).toEqual(["2026-12-05T08:00:00.000Z"]);
    });
  });
}
