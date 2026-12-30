import { limits } from "@tastik/contracts";
import { memorySessionStore } from "@quintal/auth/client";
import { beforeEach, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { aListOf, attach, later, tastikServer, testLimits, url } from "../../../server-testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";
import { onePixelPng } from "./testing.ts";

const nextYear = "2027-12-03T05:23:42.069Z";
const caps = { ...testLimits, storageBytes: 100, trialStorageBytes: 50 };
const server = tastikServer(caps);
let client: TastikClient;
let accountId: string;
let last: { headers: Headers; response: Response };

beforeEach(async () => {
  ({ client, accountId } = await server.signUp("ada@example.com", {
    fetch: async (input, init) => {
      const response = await server.app.fetch(input, init);
      last = { headers: new Headers(init?.headers), response: response.clone() };
      return response;
    },
  }));
});

async function anItem(owner = client) {
  const list = await aListOf(owner, "simple");
  return owner.createItem(list.id, { id: owner.newId(), name: "Tickets" });
}

const attachmentsOf = async (listId: string) => (await client.getList(listId)).attachments;

const open = (attachment: { listId: string; itemId: string; id: string }) =>
  client.attachmentFile(attachment.listId, attachment.itemId, attachment.id);

async function copyOf(listId: string) {
  const copy = await client.duplicateList(listId, { id: client.newId(), name: "Copy" });
  const [file] = await attachmentsOf(copy.id);
  return { listId: copy.id, ...file! };
}

test("someone else can't add, open, preview or delete an account's files", async () => {
  const { listId, id } = await anItem();
  const photo = await attach(client, { listId, id }, "photo.png", onePixelPng);
  const { client: grace } = await server.signUp("grace@example.com");
  for (const attempt of [
    () => attach(grace, { listId, id }, "x"),
    () => grace.attachmentFile(listId, id, photo.id),
    () => grace.attachmentThumbnail(listId, id, photo.id),
    () => grace.deleteAttachment(listId, id, photo.id),
  ]) {
    await rejectsWith(attempt(), 404, "list_not_found");
  }
  expect(await attachmentsOf(listId)).toEqual([photo]);
});

test("ATT-1: files added at the same time are all kept", async () => {
  const item = await anItem();
  const added = await Promise.all(
    ["one.png", "two.png", "three.png"].map((name) => attach(client, item, name)),
  );
  const kept = await attachmentsOf(item.listId);
  expect(kept.map(({ id }) => id).sort()).toEqual(added.map(({ id }) => id).sort());
});

test("ATT-1: any type is kept, and a file over 25 MiB is too large", async () => {
  const item = await anItem();
  expect((await attach(client, item, "notes", 3, "")).type).toBe("application/octet-stream");
  const page = await attach(client, item, "page.html", "<p>hi</p>", "text/html; charset=utf-8");
  expect(page.type).toBe("text/html");
  const video = attach(client, item, "video.mov", limits.attachmentBytes + 1, "video/quicktime");
  await rejectsWith(video, 413, "file_too_large");
});

test("ATT-4: a file always downloads, so an uploaded page or SVG never runs on the app's origin", async () => {
  const item = await anItem();
  for (const [name, type] of [
    ["Página – notas.html", "text/html"],
    ["logo.svg", "image/svg+xml"],
  ] as const) {
    const attachment = await attach(client, item, name, 12, type);
    await open({ ...attachment, listId: item.listId });
    const { headers } = last.response;
    expect(headers.get("content-type")).toBe(type);
    expect(headers.get("content-length")).toBe("12");
    expect(headers.get("content-disposition")).toBe(
      `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    );
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("content-security-policy")).toBe("sandbox; default-src 'none'");
  }
});

test("a phone's file transport moves the bytes, with the client's URLs and sign-in", async () => {
  const moved: { kind: string; url: string; headers: Headers }[] = [];
  const session = memorySessionStore();
  const { client: phone } = await server.signUp("phone@example.com", {
    files: {
      async upload(target, init) {
        moved.push({ kind: "upload", url: target, headers: new Headers(init.headers) });
        return server.app.fetch(target, init);
      },
      async download(target, init) {
        moved.push({ kind: "download", url: target, headers: new Headers(init.headers) });
        return (await server.app.fetch(target, init)).blob();
      },
    },
    session,
    appOrigin: "tastik://",
  });
  const item = await anItem(phone);
  const sent = new Uint8Array(64).fill(7);
  const attachment = await attach(phone, item, "beach day.png", sent);
  const opened = await phone.attachmentFile(item.listId, item.id, attachment.id);
  expect(new Uint8Array(await opened.arrayBuffer())).toEqual(sent);
  const base = `${url}/api/lists/${item.listId}/items/${item.id}/attachments/${attachment.id}`;
  expect(moved.map(({ kind, url: target }) => [kind, target])).toEqual([
    ["upload", `${base}?name=beach+day.png`],
    ["download", `${base}/file`],
  ]);
  for (const { headers } of moved) {
    expect(headers.get("authorization")).toBe(`Bearer ${await session.get()}`);
    expect(headers.get("expo-origin")).toBe("tastik://");
  }
  expect(moved[0]?.headers.get("content-type")).toBe("image/png");
});

test("an upload without its size is refused before anything is stored", async () => {
  const { listId, id } = await anItem();
  const headers = new Headers(last.headers);
  headers.set("content-type", "image/png");
  const path = `/api/lists/${listId}/items/${id}/attachments/${crypto.randomUUID()}?name=a.png`;
  const response = await server.app.fetch(`${url}${path}`, {
    method: "PUT",
    headers,
    body: new Blob([new Uint8Array(5)]).stream(),
    duplex: "half",
  } as RequestInit);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "invalid_input" });
  expect(await server.app.storedFiles()).toEqual([]);
});

test("sending the same file again returns the first, and an id used elsewhere is refused", async () => {
  const item = await anItem();
  const other = await client.createItem(item.listId, { id: client.newId(), name: "Logo" });
  const file = { id: client.newId(), name: "a.png", file: new Blob([onePixelPng]) };
  const first = await client.addAttachment(item.listId, item.id, file);
  server.now = later;
  expect(await client.addAttachment(item.listId, item.id, file)).toEqual(first);
  expect(await attachmentsOf(item.listId)).toEqual([first]);
  await rejectsWith(client.addAttachment(item.listId, other.id, file), 409, "id_taken");
});

test("ATT-7: a deleted attachment is gone and can't be opened", async () => {
  const item = await anItem();
  const kept = await attach(client, item, "kept.png");
  const removed = await attach(client, item, "removed.png");
  server.now = later;
  await client.deleteAttachment(item.listId, item.id, removed.id);
  expect(await client.getList(item.listId)).toMatchObject({
    attachments: [kept],
    updatedAt: later,
  });
  const opening = open({ ...removed, listId: item.listId });
  await rejectsWith(opening, 404, "attachment_not_found");
  const again = { id: removed.id, name: "removed.png", file: new Blob([onePixelPng]) };
  await rejectsWith(client.addAttachment(item.listId, item.id, again), 409, "id_taken");
});

test("ITM-6: deleting an item frees its files' storage, and adding it back brings them back", async () => {
  const item = await anItem();
  const plan = await attach(client, item, "plan.png", caps.storageBytes);
  await client.deleteItem(item.listId, item.id);
  expect(await attachmentsOf(item.listId)).toEqual([]);
  await rejectsWith(open({ ...plan, listId: item.listId }), 404, "item_not_found");
  expect(await server.app.storageUsed(accountId)).toBe(0);
  await client.createItem(item.listId, { id: item.id, name: item.name });
  expect(await attachmentsOf(item.listId)).toEqual([plan]);
  expect((await open({ ...plan, listId: item.listId })).size).toBe(caps.storageBytes);
});

test("ITM-7: a duplicated item doesn't carry the original's files", async () => {
  const item = await anItem();
  const attachment = await attach(client, item, "a.png");
  await client.duplicateItem(item.listId, item.id, { id: client.newId() });
  expect(await attachmentsOf(item.listId)).toEqual([attachment]);
});

test("ATT-8: during the free week the cap is the trial's, then the full one, and deleting a file makes room", async () => {
  server.app.store.subscribe(accountId, nextYear, "app_store", true);
  const item = await anItem();
  const first = await attach(client, item, "a", 40);
  await rejectsWith(attach(client, item, "b", 11), 409, "storage_limit_exceeded");
  server.app.store.subscribe(accountId, nextYear, "app_store", false);
  await attach(client, item, "b", 60);
  await rejectsWith(attach(client, item, "c", 1), 409, "storage_limit_exceeded");
  await client.deleteAttachment(item.listId, item.id, first.id);
  await attach(client, item, "d", 40);
  expect(await server.app.storageUsed(accountId)).toBe(100);
});

test("ATT-8: RevenueCat is asked about a trial only when an upload would pass the trial's cap", async () => {
  const item = await anItem();
  server.app.store.unreachable = true;
  await attach(client, item, "a", 25);
  await rejectsWith(attach(client, item, "b", 30), 503, "subscription_check_failed");
});

test("LST-10: a list copy shares the stored file, bills the copier, and outlives the original", async () => {
  const item = await anItem();
  const original = await attach(client, item, "map.png", 40);
  server.now = later;
  const copied = await copyOf(item.listId);
  expect(copied).toMatchObject({ name: "map.png", addedBy: accountId, createdAt: later });
  expect(await server.app.storageUsed(accountId)).toBe(80);
  const another = { id: client.newId(), name: "Another copy" };
  await rejectsWith(client.duplicateList(item.listId, another), 409, "storage_limit_exceeded");
  await client.deleteAttachment(item.listId, item.id, original.id);
  await server.app.removeDeletedFiles();
  expect(await server.app.storedFiles()).toEqual([`files/${original.id}`]);
  expect((await open(copied)).size).toBe(40);
  await client.deleteAttachment(copied.listId, copied.itemId, copied.id);
  await server.app.removeDeletedFiles();
  expect(await server.app.storedFiles()).toEqual([]);
  expect(await server.app.rowsIn("attachments")).toBe(0);
});

test("cleanup removes the files of deleted items, lists and accounts, many at a time", async () => {
  const item = await anItem();
  const other = await client.createItem(item.listId, { id: client.newId(), name: "Hotel" });
  for (const name of ["1.png", "2.png", "3.png", "4.png", "5.png"]) {
    await attach(client, item, name, 1);
  }
  await attach(client, other, "booking.pdf", 1);
  await client.deleteItem(item.listId, item.id);
  await server.app.removeDeletedFiles({ perRound: 2 });
  expect(await server.app.storedFiles()).toHaveLength(1);
  const { client: grace } = await server.signUp("grace@example.com");
  await attach(grace, await anItem(grace), "passport.png", 1);
  await client.deleteList(item.listId);
  await grace.deleteAccount();
  await server.app.removeDeletedFiles();
  expect(await server.app.storedFiles()).toEqual([]);
  expect(await server.app.rowsIn("attachments")).toBe(0);
});

test("ATT-5: a PNG's preview is a WebP made once and kept beside its file until no copy uses it", async () => {
  server.limits = { ...caps, storageBytes: 1_000 };
  const item = await anItem();
  const { listId, id } = item;
  const photo = await attach(client, item, "photo.png", onePixelPng);
  expect(await server.app.storedFiles()).toEqual([`files/${photo.id}`]);
  const thumbnail = await client.attachmentThumbnail(listId, id, photo.id);
  const bytes = new TextDecoder().decode(new Uint8Array(await thumbnail.arrayBuffer()));
  expect([bytes.slice(0, 4), bytes.slice(8, 12)]).toEqual(["RIFF", "WEBP"]);
  const { headers } = last.response;
  expect(headers.get("content-type")).toBe("image/webp");
  expect(headers.get("content-length")).toBe(String(thumbnail.size));
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("content-security-policy")).toBe("sandbox; default-src 'none'");
  expect(headers.get("cache-control")).toMatch(/^private,/);
  const stored = [`files/${photo.id}`, `files/${photo.id}.thumb`];
  expect(await server.app.storedFiles()).toEqual(stored);

  const copied = await copyOf(listId);
  await client.deleteAttachment(listId, id, photo.id);
  await server.app.removeDeletedFiles();
  expect(await server.app.storedFiles()).toEqual(stored);
  const again = await client.attachmentThumbnail(copied.listId, copied.itemId, copied.id);
  expect(again.size).toBe(thumbnail.size);
  await client.deleteAttachment(copied.listId, copied.itemId, copied.id);
  await server.app.removeDeletedFiles();
  expect(await server.app.storedFiles()).toEqual([]);
});

test("ATT-5: an image over the preview cap, or one that can't be read, keeps its upload and has no preview", async () => {
  server.limits = { ...caps, thumbnailBytes: onePixelPng.byteLength - 1 };
  const item = await anItem();
  const large = await attach(client, item, "large.png", onePixelPng);
  const broken = await attach(client, item, "broken.png", 8);
  for (const { id, size } of [large, broken]) {
    const preview = client.attachmentThumbnail(item.listId, item.id, id);
    await rejectsWith(preview, 404, "attachment_not_found");
    expect((await client.attachmentFile(item.listId, item.id, id)).size).toBe(size);
  }
  expect(await attachmentsOf(item.listId)).toEqual([large, broken]);
});
