import type { ListSeed } from "@tastik/client/local";
import { limits } from "@tastik/contracts";
import { onePixelPng } from "@tastik/client/testing";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

function png(name: string) {
  return new File([onePixelPng], name, { type: "image/png" });
}

function carrying(...files: File[]) {
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  return transfer;
}

describe.each([1280, 320])("attachments in the item editor at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const dialog = () =>
    width >= 1024 ? page.getByRole("complementary", { name: /item$/i }) : page.getByRole("dialog");

  afterEach(() => onlineManager.setOnline(true));

  async function editItem(
    lists: ListSeed[] = [
      { name: "Side project", kind: "simple", items: [{ name: "Landing page" }] },
    ],
  ) {
    const client = open("/", { lists });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    const [item] = (await client.getList(listId)).items;
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const files = async () => (await client.getList(listId)).attachments;
    return { client, listId, itemId: item?.id ?? "", files };
  }

  async function openEditor() {
    await page.getByRole("button", { name: "Edit Landing page" }).click();
    await expect.element(dialog().getByRole("heading", { name: "Files" })).toBeVisible();
  }

  test("ATT-2: pasting a screenshot into the item attaches it", async () => {
    const { files } = await editItem();
    await openEditor();
    const name = dialog().getByRole("textbox", { name: "Item name" });
    name
      .element()
      .dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: carrying(png("image.png")), bubbles: true }),
      );
    await expect.element(dialog().getByRole("button", { name: "Open image.png" })).toBeVisible();
    await expect.element(dialog().getByText("68 bytes", { exact: true })).toBeVisible();
    await expect.element(dialog().getByText("Added by you", { exact: true })).toBeVisible();
    await expect.poll(files).toMatchObject([{ name: "image.png", type: "image/png", size: 68 }]);
    await expect.element(name).toHaveValue("Landing page");
  });

  test("pasting cells from a spreadsheet pastes their text, not a picture of them", async () => {
    const { files } = await editItem();
    await openEditor();
    const cells = carrying(png("image.png"));
    cells.setData("text/plain", "Basic\t$9");
    cells.setData("text/html", "<table><tr><td>Basic</td><td>$9</td></tr></table>");
    const pasted = dialog()
      .getByRole("textbox", { name: "Notes" })
      .element()
      .dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: cells, bubbles: true, cancelable: true }),
      );
    expect(pasted).toBe(true);
    await expect.element(dialog().getByText("Adding image.png")).not.toBeInTheDocument();
    expect(await files()).toEqual([]);
  });

  test("ATT-1, ATT-2: dropping two images attaches both, and the row shows the badge", async () => {
    const { files } = await editItem();
    await openEditor();
    const form = dialog().getByRole("heading", { name: "Files" }).element().closest("form")!;
    const transfer = carrying(png("one.png"), png("two.png"));
    form.dispatchEvent(
      new DragEvent("dragover", { dataTransfer: transfer, bubbles: true, cancelable: true }),
    );
    await expect.element(dialog().getByText("Drop to attach")).toBeVisible();
    form.dispatchEvent(
      new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }),
    );
    await expect.element(dialog().getByRole("button", { name: "Open one.png" })).toBeVisible();
    await expect.element(dialog().getByRole("button", { name: "Open two.png" })).toBeVisible();
    await expect.poll(async () => (await files()).length).toBe(2);
    await dialog().getByRole("button", { name: "Close" }).click();
    await expect
      .element(page.getByRole("img", { name: "Files: 2, including an image" }))
      .toBeVisible();
  });

  test("ATT-2: the file picker attaches any file, and ATT-6's badge has no image marker for it", async () => {
    const { files } = await editItem();
    await openEditor();
    await expect.element(dialog().getByRole("button", { name: "Add files" })).toBeVisible();
    const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
    Object.defineProperty(input, "files", {
      value: carrying(new File(["total: 12"], "notes.txt", { type: "text/plain" })).files,
      configurable: true,
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await expect.element(dialog().getByText("notes.txt")).toBeVisible();
    await expect.element(dialog().getByText("9 bytes", { exact: true })).toBeVisible();
    await expect.poll(files).toMatchObject([{ name: "notes.txt", type: "text/plain" }]);
    await dialog().getByRole("button", { name: "Close" }).click();
    await expect.element(page.getByRole("img", { name: "Files: 1", exact: true })).toBeVisible();
  });

  test("ATT-1: a file over 25 MB is too large and isn't sent", async () => {
    const { files } = await editItem();
    await openEditor();
    const big = new File([new Uint8Array(limits.attachmentBytes + 1)], "video.mov", {
      type: "video/quicktime",
    });
    dialog()
      .getByRole("textbox", { name: "Item name" })
      .element()
      .dispatchEvent(new ClipboardEvent("paste", { clipboardData: carrying(big), bubbles: true }));
    await expect.element(dialog().getByText("video.mov is larger than 25 MB.")).toBeVisible();
    expect(await files()).toEqual([]);
  });

  test("ATT-4: opens an image in a viewer, and says when one can't be shown", async () => {
    const { client, listId, itemId } = await editItem();
    await client.addAttachment(listId, itemId, {
      id: client.newId(),
      name: "dot.png",
      file: png("dot.png"),
    });
    await client.addAttachment(listId, itemId, {
      id: client.newId(),
      name: "broken.png",
      file: new File([new Uint8Array(8)], "broken.png", { type: "image/png" }),
    });
    await openEditor();
    await dialog().getByRole("textbox", { name: "Notes" }).fill("Hero image");
    await dialog().getByRole("button", { name: "Open dot.png" }).click();
    const viewer = page.getByRole("dialog", { name: "dot.png" });
    await viewer.getByRole("img", { name: "dot.png" }).click();
    await expect
      .element(viewer.getByRole("img", { name: "dot.png" }))
      .toHaveAttribute("src", expect.stringMatching(/^blob:/));
    await expect
      .poll(
        () =>
          (viewer.getByRole("img", { name: "dot.png" }).element() as HTMLImageElement).naturalWidth,
      )
      .toBe(1);
    await viewer.getByRole("button", { name: "Close" }).click();
    await expect.element(viewer).not.toBeInTheDocument();
    await expect
      .element(dialog().getByRole("textbox", { name: "Notes" }))
      .toHaveValue("Hero image");
    await dialog().getByRole("button", { name: "Open broken.png" }).click();
    await expect
      .element(page.getByText("This image can't be shown here. Download it to open it."))
      .toBeVisible();
  });

  test("ATT-5: an image shows its thumbnail, and other files and unreadable images keep their icon", async () => {
    const { client, listId, itemId } = await editItem();
    for (const file of [
      png("dot.png"),
      new File([new Uint8Array(8)], "broken.png", { type: "image/png" }),
      new File(["total: 12"], "notes.txt", { type: "text/plain" }),
    ]) {
      await client.addAttachment(listId, itemId, { id: client.newId(), name: file.name, file });
    }
    await openEditor();
    const row = (name: string) =>
      dialog().getByRole("listitem").filter({ hasText: name }).element();
    const thumbnail = () => row("dot.png").querySelector("img");
    await expect.poll(() => thumbnail()?.naturalWidth).toBe(1);
    expect(thumbnail()?.src).toMatch(/^blob:/);
    expect(thumbnail()?.alt).toBe("");
    await expect.poll(() => row("broken.png").querySelector("img")).toBeNull();
    expect(row("broken.png").querySelector("svg")).not.toBeNull();
    expect(row("notes.txt").querySelector("img")).toBeNull();
    expect(row("notes.txt").querySelector("svg")).not.toBeNull();
    thumbnail()!.click();
    await expect
      .element(page.getByRole("dialog", { name: "dot.png" }).getByRole("img", { name: "dot.png" }))
      .toBeVisible();
  });

  test("ATT-7: deletes an attachment", async () => {
    const { client, listId, itemId, files } = await editItem();
    await client.addAttachment(listId, itemId, {
      id: client.newId(),
      name: "old.png",
      file: png("old.png"),
    });
    await openEditor();
    await dialog().getByRole("button", { name: "Delete old.png" }).click();
    await expect.element(dialog().getByText("old.png")).not.toBeInTheDocument();
    await expect.poll(files).toEqual([]);
  });

  test("says adding a file needs a connection when offline", async () => {
    const { files } = await editItem();
    await openEditor();
    onlineManager.setOnline(false);
    dialog()
      .getByRole("textbox", { name: "Item name" })
      .element()
      .dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: carrying(png("image.png")), bubbles: true }),
      );
    await expect.element(dialog().getByText("This change needs a connection.")).toBeVisible();
    expect(await files()).toEqual([]);
  });

  test("a new item has no files section until it exists", async () => {
    await editItem();
    await page.getByRole("textbox", { name: "New item" }).click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect.element(dialog().getByRole("heading", { name: "New item" })).toBeVisible();
    await expect.element(dialog().getByRole("heading", { name: "Files" })).not.toBeInTheDocument();
  });
});

describe("attachments in Portuguese", () => {
  const { state, open } = useTestApp(390);

  test("words the files section and its badge", async () => {
    const client = open("/", {
      locale: "pt-BR",
      lists: [{ name: "Projeto", kind: "simple", items: [{ name: "Página" }] }],
    });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    const [item] = (await client.getList(listId)).items;
    await client.addAttachment(listId, item?.id ?? "", {
      id: client.newId(),
      name: "tela.png",
      file: png("tela.png"),
    });
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    await expect.element(page.getByRole("img", { name: "Arquivos: 1, com imagem" })).toBeVisible();
    await page.getByRole("button", { name: "Editar Página" }).click();
    await expect.element(page.getByRole("heading", { name: "Arquivos" })).toBeVisible();
    await expect.element(page.getByText("68 bytes", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Adicionado por você", { exact: true })).toBeVisible();
  });
});
