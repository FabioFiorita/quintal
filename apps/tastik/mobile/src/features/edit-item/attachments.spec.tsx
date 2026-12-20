import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { limits } from "@tastik/contracts";
import { onePixelPng } from "@tastik/client/testing";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";
import type { DeviceFiles } from "../../integrations/files/files.ts";
import { EditItemScreen } from "./screen.tsx";

const paywallOpened = () => routerNavigations().filter((path) => path === "/subscribe");
const png = () => new Blob([onePixelPng], { type: "image/png" });

describe("files on an item on the phone", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  afterEach(() => {
    onlineManager.setOnline(true);
    setPlatform("ios");
  });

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

  test("ATT-2: a photo from the library is attached and listed with its size and who added it", async () => {
    const { files, attachments } = await editItem();
    files.willPick("library", [{ name: "IMG_0042.png", file: png() }]);
    await addFrom("Choose photos");
    await expect.element(page.getByText("IMG_0042.png")).toBeVisible();
    await expect.element(page.getByText("68 bytes", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Added by you", { exact: true })).toBeVisible();
    await expect.poll(attachments).toMatchObject([{ name: "IMG_0042.png", type: "image/png" }]);
  });

  test("ATT-1: several files at once, and one over 25 MB is too large", async () => {
    const { files, attachments } = await editItem();
    files.willPick("files", [
      { name: "brief.pdf", file: new Blob(["%PDF"], { type: "application/pdf" }) },
      { name: "notes.txt", file: new Blob(["total"], { type: "text/plain" }) },
      { name: "demo.mov", file: new Blob([new Uint8Array(limits.attachmentBytes + 1)]) },
    ]);
    await addFrom("Choose files");
    await expect.element(page.getByText("demo.mov is larger than 25 MB.")).toBeVisible();
    await expect
      .poll(async () => (await attachments()).map(({ name }) => name).sort())
      .toEqual(["brief.pdf", "notes.txt"]);
  });

  test("says when the chosen files couldn't be added", async () => {
    const { files, attachments } = await editItem();
    files.willPick("files", "fails");
    await addFrom("Choose files");
    await expect
      .element(page.getByText("The files you chose couldn't be added. Try again."))
      .toBeVisible();
    expect(await attachments()).toEqual([]);
  });

  test("says when the camera isn't allowed", async () => {
    const { files, attachments } = await editItem();
    files.willPick("camera", "denied");
    await addFrom("Take a photo");
    await expect
      .element(page.getByText("Tastik can't use the camera. Allow it in your phone's settings."))
      .toBeVisible();
    expect(await attachments()).toEqual([]);
  });

  test("ATT-4: opens an image in a viewer and shares the same bytes; other files go straight to sharing", async () => {
    const { client, files, ids } = await editItem();
    await client.addAttachment(ids.list, ids.item, {
      id: client.newId(),
      name: "dot.png",
      file: png(),
    });
    await client.addAttachment(ids.list, ids.item, {
      id: client.newId(),
      name: "notes.txt",
      file: new Blob(["total"], { type: "text/plain" }),
    });
    await page.getByRole("button", { name: "Open dot.png" }).click();
    const image = page.getByRole("img", { name: "dot.png" });
    await expect
      .poll(() => (image.element() as HTMLImageElement | null)?.naturalWidth ?? 0)
      .toBe(1);
    await page.getByRole("button", { name: "Share" }).click();
    await page.getByRole("button", { name: "Open notes.txt" }).click();
    await expect
      .poll(() => files.shared().map(({ type }) => type))
      .toEqual(["image/png", "text/plain"]);
    const [image0, text] = files.shared();
    expect(new Uint8Array((await image0?.file?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(
      onePixelPng,
    );
    expect(await text?.file?.text()).toBe("total");
  });

  test("ATT-5: an image shows its thumbnail, and other files and unreadable images keep their icon", async () => {
    const { client, ids } = await editItem();
    for (const [name, file] of [
      ["dot.png", png()],
      ["broken.png", new Blob([new Uint8Array(8)], { type: "image/png" })],
      ["notes.txt", new Blob(["total"], { type: "text/plain" })],
    ] as const) {
      await client.addAttachment(ids.list, ids.item, { id: client.newId(), name, file });
    }
    const row = (name: string) => page.getByRole("button", { name: `Open ${name}` }).element();
    const thumbnail = () => row("dot.png").querySelector("img");
    await expect.poll(() => thumbnail()?.naturalWidth).toBe(1);
    expect(thumbnail()?.alt).toBe("");
    await expect.poll(() => row("broken.png").querySelector("img")).toBeNull();
    expect(row("broken.png").querySelector("svg")).not.toBeNull();
    expect(row("notes.txt").querySelector("img")).toBeNull();
    expect(row("notes.txt").querySelector("svg")).not.toBeNull();
  });

  test("ATT-7: asks before deleting a file, Cancel keeps it, and Delete removes it", async () => {
    const { client, ids, attachments } = await editItem();
    await client.addAttachment(ids.list, ids.item, {
      id: client.newId(),
      name: "old.png",
      file: png(),
    });
    const question = page.getByRole("alertdialog", { name: "Delete old.png?" });
    await page.getByRole("button", { name: "Delete old.png" }).click();
    await expect.element(question.getByText("The file is gone for good.")).toBeVisible();
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(page.getByText("old.png")).toBeVisible();
    expect((await attachments()).map(({ name }) => name)).toEqual(["old.png"]);

    await page.getByRole("button", { name: "Delete old.png" }).click();
    await question.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(page.getByText("old.png")).not.toBeInTheDocument();
    await expect.poll(attachments).toEqual([]);
  });

  test("PAY-1: on a lapsed subscription, adding or deleting a file opens the paywall without an error", async () => {
    const { client, files, ids, attachments } = await editItem();
    await client.addAttachment(ids.list, ids.item, {
      id: client.newId(),
      name: "old.png",
      file: png(),
    });
    client.lapse();
    await page.getByRole("button", { name: "Delete old.png" }).click();
    await page
      .getByRole("alertdialog", { name: "Delete old.png?" })
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect.poll(paywallOpened).toEqual(["/subscribe"]);
    files.willPick("library", [{ name: "IMG_0042.png", file: png() }]);
    await addFrom("Choose photos");
    await expect.poll(paywallOpened).toEqual(["/subscribe", "/subscribe"]);
    await expect.element(page.getByText("old.png")).toBeVisible();
    expect((await attachments()).map(({ name }) => name)).toEqual(["old.png"]);
    expect(page.getByRole("alert").elements()).toEqual([]);
  });

  test("says adding a file needs a connection when offline", async () => {
    const { files, attachments } = await editItem();
    await expect.element(page.getByRole("button", { name: "Add files" })).toBeVisible();
    onlineManager.setOnline(false);
    files.willPick("library", [{ name: "IMG_0042.png", file: png() }]);
    await addFrom("Choose photos");
    await expect.element(page.getByText("This change needs a connection.")).toBeVisible();
    expect(await attachments()).toEqual([]);
  });

  test("ATT-6: a row shows how many files its item has and whether one is an image", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing page" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        const listId = list?.id ?? "";
        const itemId = (await local.getList(listId)).items[0]?.id ?? "";
        await local.addAttachment(listId, itemId, {
          id: local.newId(),
          name: "dot.png",
          file: png(),
        });
      },
    });
    await expect
      .element(page.getByRole("img", { name: "Files: 1, including an image" }))
      .toBeVisible();
  });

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

  test("on Android, the picker opens once the menu closes too", async () => {
    setPlatform("android");
    const { files, attachments } = await editItem();
    const sheetOpen = sheetsOpenWhenPicking(files.files);
    files.willPick("library", [{ name: "IMG_0042.png", file: png() }]);
    await addFrom("Choose photos");
    await expect.poll(attachments).toMatchObject([{ name: "IMG_0042.png" }]);
    expect(sheetOpen).toEqual([false]);
  });
});
