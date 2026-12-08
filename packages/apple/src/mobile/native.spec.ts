import { beforeEach, expect, test, vi } from "vitest";

const native = vi.hoisted(() => ({
  files: new Map<string, string>(),
  reloads: 0,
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
  }),
}));
vi.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK: 0 }));

const { createAppleWidgetShelf } = await import("./native.ts");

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
