import { limits } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import type { TastikClientSources } from "./local.ts";
import { onePixelPng, rejectsWith } from "./testing.ts";

const storageBytes = 100;

function bytes(length: number, fill = 7) {
  return new Uint8Array(length).fill(fill);
}

function png(length: number, fill = 1) {
  return new Blob([bytes(length, fill)], { type: "image/png" });
}

export function testAttachments(
  name: string,
  freshClient: (sources: TastikClientSources) => TastikClient | Promise<TastikClient>,
) {
  describe(name, () => {
    const start = "2026-01-01T00:00:00.000Z";
    const later = "2026-01-01T00:00:05.000Z";
    const missing = "00000000-0000-4000-8000-999999999999";
    let now: string;
    let client: TastikClient;
    let accountId: string;

    beforeEach(async () => {
      let sequence = 0;
      now = start;
      client = await freshClient({
        limits: {
          listsPerAccount: 5,
          itemsPerList: 5,
          tagsPerList: 3,
          searchResults: 50,
          storageBytes,
        },
        now: () => now,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      accountId = (await client.session())!.account.id;
    });

    async function listWithItem() {
      const list = await client.createList({
        id: client.newId(),
        name: "Side project",
        kind: "simple",
      });
      const item = await client.createItem(list.id, { id: client.newId(), name: "Landing page" });
      return { list, item };
    }

    test("ATT-1: files added at the same time are all kept", async () => {
      const { list, item } = await listWithItem();
      const added = await Promise.all(
        ["one.png", "two.png", "three.png"].map((name) =>
          client.addAttachment(list.id, item.id, { id: client.newId(), name, file: png(5) }),
        ),
      );
      const kept = (await client.getList(list.id)).attachments;
      expect(kept.map(({ id }) => id).sort()).toEqual(added.map(({ id }) => id).sort());
    });

    test("ATT-1, ATT-3: two images on one item are listed with their sizes and who added them", async () => {
      const { list, item } = await listWithItem();
      now = later;
      const first = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "Screenshot 1.png",
        file: png(10),
      });
      const second = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "Captura de tela – página.png",
        file: png(20, 2),
      });
      expect(first).toEqual({
        id: first.id,
        itemId: item.id,
        name: "Screenshot 1.png",
        type: "image/png",
        size: 10,
        addedBy: accountId,
        createdAt: later,
      });
      const detail = await client.getList(list.id);
      expect(detail.attachments).toEqual([first, second]);
      expect(detail.updatedAt).toBe(later);
    });

    test("ATT-1: any type is kept, and a file over 25 MiB is too large", async () => {
      const { list, item } = await listWithItem();
      const notes = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "notes",
        file: new Blob([bytes(3)]),
      });
      expect(notes.type).toBe("application/octet-stream");
      const page = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "page.html",
        file: new Blob(["<p>hi</p>"], { type: "text/html; charset=utf-8" }),
      });
      expect(page.type).toBe("text/html");
      await rejectsWith(
        client.addAttachment(list.id, item.id, {
          id: client.newId(),
          name: "video.mov",
          file: new Blob([bytes(limits.attachmentBytes + 1)], { type: "video/quicktime" }),
        }),
        413,
        "file_too_large",
      );
    });

    test("ATT-1: a file name has 1 to 255 characters", async () => {
      const { list, item } = await listWithItem();
      for (const invalid of ["", "   ", "a".repeat(256), "line\nbreak"]) {
        await rejectsWith(
          client.addAttachment(list.id, item.id, {
            id: client.newId(),
            name: invalid,
            file: png(1),
          }),
          400,
          "invalid_input",
        );
      }
      const longest = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: `  ${"a".repeat(255)}  `,
        file: png(1),
      });
      expect(longest.name).toBe("a".repeat(255));
    });

    test("ATT-4: opening a file gives back the bytes that were uploaded", async () => {
      const { list, item } = await listWithItem();
      const sent = bytes(50, 42);
      const attachment = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "receipt.pdf",
        file: new Blob([sent], { type: "application/pdf" }),
      });
      const file = await client.attachmentFile(list.id, item.id, attachment.id);
      expect(new Uint8Array(await file.arrayBuffer())).toEqual(sent);
      expect(file.type).toBe("application/pdf");
    });

    test("ATT-5: an image has a small preview, and other files have none", async () => {
      const { list, item } = await listWithItem();
      const photo = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "logo.png",
        file: new Blob([onePixelPng], { type: "image/png" }),
      });
      const thumbnail = await client.attachmentThumbnail(list.id, item.id, photo.id);
      expect(thumbnail.type).toMatch(/^image\//);
      expect(thumbnail.size).toBeGreaterThan(0);
      const receipt = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "receipt.pdf",
        file: new Blob([bytes(10)], { type: "application/pdf" }),
      });
      await rejectsWith(
        client.attachmentThumbnail(list.id, item.id, receipt.id),
        404,
        "attachment_not_found",
      );
      await client.deleteAttachment(list.id, item.id, photo.id);
      await rejectsWith(
        client.attachmentThumbnail(list.id, item.id, photo.id),
        404,
        "attachment_not_found",
      );
    });

    test("sending the same file again returns the first, and an id used elsewhere is refused", async () => {
      const { list, item } = await listWithItem();
      const other = await client.createItem(list.id, { id: client.newId(), name: "Logo" });
      const id = client.newId();
      const first = await client.addAttachment(list.id, item.id, {
        id,
        name: "a.png",
        file: png(10),
      });
      now = later;
      expect(
        await client.addAttachment(list.id, item.id, { id, name: "a.png", file: png(10) }),
      ).toEqual(first);
      expect((await client.getList(list.id)).attachments).toEqual([first]);
      await rejectsWith(
        client.addAttachment(list.id, other.id, { id, name: "a.png", file: png(10) }),
        409,
        "id_taken",
      );
    });

    test("refuses files on a list or item that isn't there", async () => {
      const { list, item } = await listWithItem();
      const file = { id: client.newId(), name: "a.png", file: png(1) };
      await rejectsWith(client.addAttachment(missing, item.id, file), 404, "list_not_found");
      await rejectsWith(client.addAttachment(list.id, missing, file), 404, "item_not_found");
      await rejectsWith(
        client.attachmentFile(list.id, item.id, missing),
        404,
        "attachment_not_found",
      );
      await rejectsWith(
        client.deleteAttachment(list.id, item.id, missing),
        404,
        "attachment_not_found",
      );
    });

    test("ATT-7: a deleted attachment is gone and can't be opened", async () => {
      const { list, item } = await listWithItem();
      const kept = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "kept.png",
        file: png(5),
      });
      const removed = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "removed.png",
        file: png(5),
      });
      now = later;
      await client.deleteAttachment(list.id, item.id, removed.id);
      const detail = await client.getList(list.id);
      expect(detail.attachments).toEqual([kept]);
      expect(detail.updatedAt).toBe(later);
      await rejectsWith(
        client.attachmentFile(list.id, item.id, removed.id),
        404,
        "attachment_not_found",
      );
      await rejectsWith(
        client.deleteAttachment(list.id, item.id, removed.id),
        404,
        "attachment_not_found",
      );
      await rejectsWith(
        client.addAttachment(list.id, item.id, {
          id: removed.id,
          name: "removed.png",
          file: png(5),
        }),
        409,
        "id_taken",
      );
    });

    test("deleting an item takes its files with it, and frees their storage", async () => {
      const { list, item } = await listWithItem();
      const attachment = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "big.png",
        file: png(storageBytes),
      });
      await client.deleteItem(list.id, item.id);
      expect((await client.getList(list.id)).attachments).toEqual([]);
      await rejectsWith(
        client.attachmentFile(list.id, item.id, attachment.id),
        404,
        "item_not_found",
      );
      const next = await client.createItem(list.id, { id: client.newId(), name: "Again" });
      await client.addAttachment(list.id, next.id, {
        id: client.newId(),
        name: "big.png",
        file: png(storageBytes),
      });
    });

    test("ITM-6: an item added back with its id has its files again", async () => {
      const { list, item } = await listWithItem();
      const attachment = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "plan.png",
        file: png(5),
      });
      await client.deleteItem(list.id, item.id);
      await client.createItem(list.id, { id: item.id, name: item.name });
      expect((await client.getList(list.id)).attachments).toEqual([attachment]);
      expect((await client.attachmentFile(list.id, item.id, attachment.id)).size).toBe(5);
    });

    test("ATT-8: an upload past the storage cap is refused, and deleting a file makes room", async () => {
      const { list, item } = await listWithItem();
      const first = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "first.png",
        file: png(storageBytes - 10),
      });
      await rejectsWith(
        client.addAttachment(list.id, item.id, {
          id: client.newId(),
          name: "b.png",
          file: png(11),
        }),
        409,
        "storage_limit_exceeded",
      );
      await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "c.png",
        file: png(10),
      });
      await client.deleteAttachment(list.id, item.id, first.id);
      await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "d.png",
        file: png(80),
      });
    });

    test("LST-10: a duplicated list copies its files, and the copies count against the copier", async () => {
      const { list, item } = await listWithItem();
      const sent = bytes(40, 9);
      const original = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "plan.png",
        file: new Blob([sent], { type: "image/png" }),
      });
      now = later;
      const copy = await client.duplicateList(list.id, {
        id: client.newId(),
        name: "Side project Copy",
      });
      const copied = await client.getList(copy.id);
      const [copiedItem] = copied.items;
      expect(copied.attachments).toEqual([
        {
          ...original,
          id: expect.not.stringMatching(original.id),
          itemId: copiedItem!.id,
          addedBy: accountId,
          createdAt: later,
        },
      ]);
      await client.deleteAttachment(list.id, item.id, original.id);
      const file = await client.attachmentFile(copy.id, copiedItem!.id, copied.attachments[0]!.id);
      expect(new Uint8Array(await file.arrayBuffer())).toEqual(sent);
      await rejectsWith(
        client.addAttachment(list.id, item.id, {
          id: client.newId(),
          name: "x.png",
          file: png(61),
        }),
        409,
        "storage_limit_exceeded",
      );
      await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "y.png",
        file: png(30),
      });
      await rejectsWith(
        client.duplicateList(copy.id, { id: client.newId(), name: "Another copy" }),
        409,
        "storage_limit_exceeded",
      );
    });

    test("ITM-7: a duplicated item doesn't carry the original's files", async () => {
      const { list, item } = await listWithItem();
      const attachment = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "a.png",
        file: png(1),
      });
      await client.duplicateItem(list.id, item.id, { id: client.newId() });
      expect((await client.getList(list.id)).attachments).toEqual([attachment]);
    });
  });
}
