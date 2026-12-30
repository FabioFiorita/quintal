import type { ListSeed } from "@tastik/client/sandbox";
import { onePixelPng } from "@tastik/client/testing";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

function png(name: string) {
  return new File([onePixelPng], name, { type: "image/png" });
}

function carrying(...files: File[]) {
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  return transfer;
}

describe("attachments in the item editor", () => {
  const { state, open } = useTestApp(320);
  const dialog = () => page.getByRole("dialog");

  afterEach(() => onlineManager.setOnline(true));

  async function editItem(
    lists: ListSeed[] = [
      { name: "Side project", kind: "simple", items: [{ name: "Landing page" }] },
    ],
  ) {
    const client = await open("/", { lists });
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

  test("pasting text or cells from a spreadsheet is left to the browser, with no picture of them", async () => {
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
    const words = new DataTransfer();
    words.setData("text/plain", "Basic");
    const typed = dialog()
      .getByRole("textbox", { name: "Notes" })
      .element()
      .dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: words, bubbles: true, cancelable: true }),
      );
    expect(typed).toBe(true);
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
    const leftToBrowser = form.dispatchEvent(
      new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }),
    );
    expect(leftToBrowser).toBe(false);
    await expect.element(dialog().getByRole("button", { name: "Open one.png" })).toBeVisible();
    await expect.element(dialog().getByRole("button", { name: "Open two.png" })).toBeVisible();
    await expect.poll(async () => (await files()).length).toBe(2);
    await dialog().getByRole("button", { name: "Close" }).click();
    await expect
      .element(page.getByRole("img", { name: "Files: 2, including an image" }))
      .toBeVisible();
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

  test("ATT-7: asks before deleting a file, Cancel keeps it, and Delete removes it", async () => {
    const name = "Screenshot_20261220_143205_Chrome_old.png";
    const { client, listId, itemId, files } = await editItem();
    await client.addAttachment(listId, itemId, {
      id: client.newId(),
      name,
      file: png(name),
    });
    await openEditor();
    const question = page.getByRole("alertdialog", { name: `Delete ${name}?` });
    await dialog()
      .getByRole("button", { name: `Delete ${name}` })
      .click();
    await expect.element(question.getByText("The file is gone for good.")).toBeVisible();
    expect(question.element().scrollWidth).toBeLessThanOrEqual(question.element().clientWidth);
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(dialog().getByText(name)).toBeVisible();
    expect((await files()).map((file) => file.name)).toEqual([name]);

    await dialog()
      .getByRole("button", { name: `Delete ${name}` })
      .click();
    await question.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(dialog().getByText(name)).not.toBeInTheDocument();
    await expect.poll(files).toEqual([]);
  });
});
