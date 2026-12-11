import { beforeEach, expect, test, vi } from "vitest";

const native = vi.hoisted(() => ({
  files: new Map<string, string>(),
  reloads: 0,
  replaced: [] as unknown[][],
}));

vi.mock("expo", () => ({
  requireNativeModule: () => ({
    async writeAppGroupFile(appGroup: string, name: string, contents: string | null) {
      const path = `${appGroup}/${name}`;
      if (contents === null) native.files.delete(path);
      else native.files.set(path, contents);
    },
    reloadAllTimelines() {
      native.reloads += 1;
    },
    async replaceAlarms(json: string, tint: string, takeIntents: string) {
      native.replaced.push([JSON.parse(json), tint, takeIntents]);
      return [];
    },
  }),
}));
vi.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK: 0 }));

const { createAppleAlarmClock, createAppleWidgetShelf } = await import("./native.ts");

const appGroup = "group.com.example.app";

beforeEach(() => {
  native.files.clear();
});

test("what the app writes for the widget replaces a problem the widget noted on its own", async () => {
  native.files.set(`${appGroup}/widget-problem.json`, '{"problem":"subscribe","doseId":"d1"}');
  const shelf = createAppleWidgetShelf(appGroup);
  await shelf.writeSnapshot({ server: "https://example.com", snapshot: { doses: [] } });
  expect([...native.files.keys()]).toEqual([`${appGroup}/widget-snapshot.json`]);

  native.files.set(`${appGroup}/widget-problem.json`, '{"problem":"offline","doseId":"d1"}');
  await shelf.writeSnapshot(null);
  expect([...native.files.keys()]).toEqual([]);
});

test("REM-10: an alarm hands Swift its doses as one string, the shape the Take intent keeps", async () => {
  const clock = createAppleAlarmClock({ tint: "app-tint", takeIntents: "AppAlarmTake" });
  await clock.replace([
    {
      id: "a1",
      at: "2026-12-04T11:00:00.000Z",
      title: "It's time to take Losartana",
      take: { label: "Take", doses: [{ id: "d1", version: 2 }] },
    },
    { id: "a2", at: "2026-12-04T12:00:00.000Z", title: "It's time to take Losartana", take: null },
  ]);
  expect(native.replaced).toEqual([
    [
      [
        {
          id: "a1",
          at: "2026-12-04T11:00:00.000Z",
          title: "It's time to take Losartana",
          take: { label: "Take", doses: '[{"id":"d1","version":2}]' },
        },
        {
          id: "a2",
          at: "2026-12-04T12:00:00.000Z",
          title: "It's time to take Losartana",
          take: null,
        },
      ],
      "app-tint",
      "AppAlarmTake",
    ],
  ]);
});
