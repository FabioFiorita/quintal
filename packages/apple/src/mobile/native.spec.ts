import { beforeEach, expect, test, vi } from "vitest";

const native = vi.hoisted(() => ({
  files: new Map<string, string>(),
  reloads: 0,
  shortcutUpdates: [] as string[],
  replaced: [] as unknown[][],
  installed: true,
  respond: [] as string[],
  requestedPage: null as string | null,
  pageListeners: new Set<() => void>(),
}));

vi.mock("expo", () => {
  const module = {
    async writeAppGroupFile(appGroup: string, name: string, contents: string | null) {
      const path = `${appGroup}/${name}`;
      if (contents === null) native.files.delete(path);
      else native.files.set(path, contents);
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
    appleModelAvailability: async () => "available",
    async appleModelRespond(request: string) {
      native.respond.push(request);
      return '{"name":"Losartana"}';
    },
  };
  return {
    requireNativeModule: () => module,
    requireOptionalNativeModule: () => (native.installed ? module : null),
  };
});
vi.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK: 0 }));

const {
  appleFoundationModel,
  createAppleAlarmClock,
  createAppleWidgetShelf,
  followRequestedPages,
} = await import("./native.ts");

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

test("SYS-4: reloading the widgets also has Siri read the app's shortcut parameters again, when the app has shortcuts", async () => {
  native.reloads = 0;
  await createAppleWidgetShelf(appGroup).reloadWidgets();
  await createAppleWidgetShelf(appGroup, { shortcuts: "AppShortcuts" }).reloadWidgets();
  expect(native.reloads).toBe(2);
  expect(native.shortcutUpdates).toEqual(["AppShortcuts"]);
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

test("Apple's model goes through the module, and there's none where the module isn't installed", async () => {
  const model = appleFoundationModel();
  expect(await model?.availability()).toBe("available");
  expect(await model?.respond('{"prompt":"Losartana"}')).toBe('{"name":"Losartana"}');
  expect(native.respond).toEqual(['{"prompt":"Losartana"}']);

  native.installed = false;
  expect(appleFoundationModel()).toBeNull();
});

test("SYS-8: the app opens the page an App Intent asked for before JavaScript started, then each new one, until it stops", () => {
  const opened: string[] = [];
  native.requestedPage = "/medicines/m1";
  const stop = followRequestedPages((path) => opened.push(path));
  expect(opened).toEqual(["/medicines/m1"]);

  requestPage("/medicines/m2");
  expect(opened).toEqual(["/medicines/m1", "/medicines/m2"]);

  stop();
  requestPage("/medicines/m3");
  expect(opened).toEqual(["/medicines/m1", "/medicines/m2"]);
});
