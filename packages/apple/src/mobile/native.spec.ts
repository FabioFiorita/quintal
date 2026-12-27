import { focusManager } from "@tanstack/react-query";
import { beforeEach, expect, test, vi } from "vitest";

const native = vi.hoisted(() => ({
  files: new Map<string, string>(),
  reloads: 0,
  usage: null as string | null,
  shortcutUpdates: [] as string[],
  replaced: [] as unknown[][],
  requestedPage: null as string | null,
  pageListeners: new Set<() => void>(),
  opened: [] as string[],
}));

vi.mock("expo", () => {
  const module = {
    async writeAppGroupFile(appGroup: string, name: string, contents: string | null) {
      const path = `${appGroup}/${name}`;
      if (contents === null) native.files.delete(path);
      else native.files.set(path, contents);
    },
    async takeUsageEvents() {
      const waiting = native.usage;
      native.usage = null;
      return waiting;
    },
    reloadAllTimelines() {
      native.reloads += 1;
    },
    updateAppShortcuts(shortcuts: string) {
      native.shortcutUpdates.push(shortcuts);
    },
    async replaceAlarms(json: string, tint: string, takeIntents: string) {
      native.replaced.push([JSON.parse(json), tint, takeIntents]);
      return [];
    },
    takeRequestedPage() {
      const page = native.requestedPage;
      native.requestedPage = null;
      return page;
    },
    addListener(_event: string, listener: () => void) {
      native.pageListeners.add(listener);
      return { remove: () => native.pageListeners.delete(listener) };
    },
  };
  return {
    requireNativeModule: () => module,
  };
});
vi.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK: 0 }));
vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
  Linking: { openURL: async (url: string) => native.opened.push(url) },
}));

const { createAppleAlarmClock, createAppleWidgetShelf, openRequestedPages, recordAppleUsage } =
  await import("./native.ts");

const requestPage = (path: string) => {
  native.requestedPage = path;
  for (const listener of native.pageListeners) listener();
};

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

test("SYS-8: the app opens the page an App Intent asked for before JavaScript started, then each new one, until it stops", () => {
  native.requestedPage = "/medicines/m1";
  const stop = openRequestedPages((path) => `app:/${path}`);
  expect(native.opened).toEqual(["app://medicines/m1"]);

  requestPage("/medicines/m2");
  expect(native.opened).toEqual(["app://medicines/m1", "app://medicines/m2"]);

  stop();
  requestPage("/medicines/m3");
  expect(native.opened).toEqual(["app://medicines/m1", "app://medicines/m2"]);
});

test("PLT-8: what widgets, alarms and Siri counted is recorded once, at launch and when the app returns", async () => {
  const recorded: unknown[] = [];
  const counted = (via: string) =>
    JSON.stringify([{ event: "dose_taken", properties: { timing: "on_time", via } }]);
  native.usage = counted("widget");
  recordAppleUsage(
    {
      integrations: {
        analytics: { record: (event, properties) => recorded.push([event, properties]) },
      },
      ready: Promise.resolve(),
      reporting: { report: (error) => recorded.push(error) },
    },
    appGroup,
  );
  const widget = ["dose_taken", { timing: "on_time", via: "widget" }];
  await vi.waitFor(() => expect(recorded).toEqual([widget]));

  native.usage = counted("siri");
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  const siri = ["dose_taken", { timing: "on_time", via: "siri" }];
  await vi.waitFor(() => expect(recorded).toEqual([widget, siri]));
});
