import { useTestScreen } from "../../testing/screen.tsx";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { DeviceFiles } from "../../integrations/files/files.ts";
import { EditItemScreen } from "./screen.tsx";

const png = () => new Blob(["photo"], { type: "image/png" });

describe("files on an item on Android", () => {
  const { show } = useTestScreen();

  function sheetsOpenWhenPicking(device: DeviceFiles) {
    const seen: boolean[] = [];
    const pick = device.pick.bind(device);
    device.pick = async (source) => {
      seen.push(document.querySelector('[role="dialog"]') !== null);
      return pick(source);
    };
    return seen;
  }

  async function editItem() {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const shown = await show(<Screen />, {
      lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing page" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        ids.list = list?.id ?? "";
        ids.item = (await local.getList(ids.list)).items[0]?.id ?? "";
      },
    });
    const attachments = async () => (await shown.client.getList(ids.list)).attachments;
    return { ...shown, ids, attachments };
  }

  async function addFrom(source: string) {
    await page.getByRole("button", { name: "Add files" }).click();
    await page.getByRole("button", { name: source }).click();
  }

  test("opens the camera, photos or files only after the Add files menu has left the screen", async () => {
    const { files, attachments } = await editItem();
    const sheetOpen = sheetsOpenWhenPicking(files.files);
    files.willPick("camera", [{ name: "photo.png", file: png() }]);
    files.willPick("library", [{ name: "IMG_0042.png", file: png() }]);
    files.willPick("files", [{ name: "brief.txt", file: new Blob(["Hero"]) }]);
    await addFrom("Take a photo");
    await expect.poll(async () => (await attachments()).length).toBe(1);
    await addFrom("Choose photos");
    await expect.poll(async () => (await attachments()).length).toBe(2);
    await addFrom("Choose files");
    await expect.poll(async () => (await attachments()).length).toBe(3);
    expect(sheetOpen).toEqual([false, false, false]);
  });
});
