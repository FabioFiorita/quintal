import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTastikClient } from "./http.ts";
import { onePixelPng, rejectsWith } from "./testing.ts";

const url = "http://tastik.test";
const nextYear = "2027-12-03T05:23:42.069Z";
let server: Awaited<ReturnType<typeof createTestApp>>;
let storage: { storageBytes: number; trialStorageBytes: number; thumbnailBytes?: number } = {
  storageBytes: 1_000,
  trialStorageBytes: 100,
};

beforeAll(async () => {
  server = await createTestApp({ limits: () => storage });
});

afterAll(async () => server?.dispose());

beforeEach(async () => {
  storage = { storageBytes: 1_000, trialStorageBytes: 100 };
  await server.reset();
});

async function signedIn(email: string) {
  const responses: Response[] = [];
  const headers: Headers[] = [];
  const client = createTastikClient(url, {
    fetch: async (input, init) => {
      headers.push(new Headers(init?.headers));
      const response = await server.fetch(input, init);
      responses.push(response.clone());
      return response;
    },
    session: memorySessionStore(),
    newId: () => crypto.randomUUID(),
  });
  await client.signUp({ email, password: "correct horse battery" });
  const accountId = (await client.session())!.account.id;
  return {
    client,
    accountId,
    lastResponse: () => responses.at(-1)!,
    lastHeaders: () => headers.at(-1)!,
  };
}

async function itemIn(client: ReturnType<typeof createTastikClient>) {
  const list = await client.createList({ id: client.newId(), name: "Trip", kind: "simple" });
  const item = await client.createItem(list.id, { id: client.newId(), name: "Tickets" });
  return { list, item };
}

function file(size: number, type = "image/png") {
  return new Blob([new Uint8Array(size).fill(3)], { type });
}

const png = () => new Blob([onePixelPng], { type: "image/png" });

test("someone else can't see, open, preview or delete an account's files", async () => {
  const ada = await signedIn("ada@example.com");
  const grace = await signedIn("grace@example.com");
  const { list, item } = await itemIn(ada.client);
  const attachment = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "ticket.pdf",
    file: file(10, "application/pdf"),
  });
  await rejectsWith(
    grace.client.addAttachment(list.id, item.id, {
      id: grace.client.newId(),
      name: "x",
      file: file(1),
    }),
    404,
    "list_not_found",
  );
  await rejectsWith(
    grace.client.attachmentFile(list.id, item.id, attachment.id),
    404,
    "list_not_found",
  );
  await rejectsWith(
    grace.client.deleteAttachment(list.id, item.id, attachment.id),
    404,
    "list_not_found",
  );
  const photo = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "photo.png",
    file: png(),
  });
  await rejectsWith(
    grace.client.attachmentThumbnail(list.id, item.id, photo.id),
    404,
    "list_not_found",
  );
  expect((await ada.client.getList(list.id)).attachments).toEqual([attachment, photo]);
});

test("ATT-4: a file always downloads, so an uploaded page or SVG never runs on the app's origin", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  for (const [name, type] of [
    ["Página – notas.html", "text/html"],
    ["logo.svg", "image/svg+xml"],
    ["photo.png", "image/png"],
  ] as const) {
    const attachment = await ada.client.addAttachment(list.id, item.id, {
      id: ada.client.newId(),
      name,
      file: file(12, type),
    });
    await ada.client.attachmentFile(list.id, item.id, attachment.id);
    const headers = ada.lastResponse().headers;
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
  const sessions = memorySessionStore();
  const client = createTastikClient(url, {
    fetch: (input, init) => server.fetch(input, init),
    files: {
      async upload(target, init) {
        moved.push({ kind: "upload", url: target, headers: new Headers(init.headers) });
        return server.fetch(target, init);
      },
      async download(target, init) {
        moved.push({ kind: "download", url: target, headers: new Headers(init.headers) });
        return (await server.fetch(target, init)).blob();
      },
    },
    session: sessions,
    appOrigin: "tastik-dev://",
    newId: () => crypto.randomUUID(),
  });
  await client.signUp({ email: "ada@example.com", password: "correct horse battery" });
  const { list, item } = await itemIn(client);
  const sent = new Uint8Array(64).fill(7);
  const attachment = await client.addAttachment(list.id, item.id, {
    id: client.newId(),
    name: "beach day.png",
    file: new Blob([sent], { type: "image/png" }),
  });
  const opened = await client.attachmentFile(list.id, item.id, attachment.id);
  expect(new Uint8Array(await opened.arrayBuffer())).toEqual(sent);
  const base = `${url}/api/lists/${list.id}/items/${item.id}/attachments/${attachment.id}`;
  expect(moved.map(({ kind, url: target }) => [kind, target])).toEqual([
    ["upload", `${base}?name=beach+day.png`],
    ["download", `${base}/file`],
  ]);
  for (const { headers } of moved) {
    expect(headers.get("authorization")).toBe(`Bearer ${await sessions.get()}`);
    expect(headers.get("expo-origin")).toBe("tastik-dev://");
  }
  expect(moved[0]?.headers.get("content-type")).toBe("image/png");
});

test("an upload without its size is refused before anything is stored", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  await ada.client.getList(list.id);
  const headers = ada.lastHeaders();
  headers.set("content-type", "image/png");
  const response = await server.fetch(
    `${url}/api/lists/${list.id}/items/${item.id}/attachments/${crypto.randomUUID()}?name=a.png`,
    {
      method: "PUT",
      headers,
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(5));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit,
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "invalid_input" });
  expect(await server.storedFiles()).toEqual([]);
});

test("ATT-8: during the free week the cap is the trial's, then the full one", async () => {
  const ada = await signedIn("ada@example.com");
  server.store.subscribe(ada.accountId, nextYear, "app_store", true);
  const { list, item } = await itemIn(ada.client);
  await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "a",
    file: file(90),
  });
  await rejectsWith(
    ada.client.addAttachment(list.id, item.id, {
      id: ada.client.newId(),
      name: "b",
      file: file(11),
    }),
    409,
    "storage_limit_exceeded",
  );
  server.store.subscribe(ada.accountId, nextYear, "app_store", false);
  await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "b",
    file: file(11),
  });
  await rejectsWith(
    ada.client.addAttachment(list.id, item.id, {
      id: ada.client.newId(),
      name: "c",
      file: file(900),
    }),
    409,
    "storage_limit_exceeded",
  );
  expect(await server.storageUsed(ada.accountId)).toBe(101);
});

test("ATT-8: RevenueCat is asked about a trial only when an upload would pass the trial's cap", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  server.store.unreachable = true;
  await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "a",
    file: file(50),
  });
  await rejectsWith(
    ada.client.addAttachment(list.id, item.id, {
      id: ada.client.newId(),
      name: "b",
      file: file(60),
    }),
    503,
    "subscription_check_failed",
  );
});

test("LST-10: a list copy shares the stored file, bills the copier, and outlives the original", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const original = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "map.png",
    file: file(40),
  });
  expect(await server.storageUsed(ada.accountId)).toBe(40);
  const copy = await ada.client.duplicateList(list.id, {
    id: ada.client.newId(),
    name: "Trip Copy",
  });
  expect(await server.storageUsed(ada.accountId)).toBe(80);
  expect(await server.storedFiles()).toEqual([`files/${original.id}`]);
  await ada.client.deleteList(list.id);
  expect(await server.storageUsed(ada.accountId)).toBe(40);
  const [copied] = (await ada.client.getList(copy.id)).attachments;
  const bytes = await ada.client.attachmentFile(copy.id, copied!.itemId, copied!.id);
  expect(bytes.size).toBe(40);
});

test("ATT-7: the cleanup job removes a deleted file's stored object and its row", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const kept = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "kept.png",
    file: file(5),
  });
  const removed = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "removed.png",
    file: file(5),
  });
  await ada.client.deleteAttachment(list.id, item.id, removed.id);
  expect(await server.storedFiles()).toHaveLength(2);
  await server.removeDeletedFiles();
  expect(await server.storedFiles()).toEqual([`files/${kept.id}`]);
  expect(await server.rowsIn("attachments")).toBe(1);
});

test("LST-10: cleanup keeps a file a copy still uses, and removes it once both are deleted", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const original = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "map.png",
    file: file(40),
  });
  const copy = await ada.client.duplicateList(list.id, {
    id: ada.client.newId(),
    name: "Trip Copy",
  });
  await ada.client.deleteAttachment(list.id, item.id, original.id);
  await server.removeDeletedFiles();
  expect(await server.storedFiles()).toEqual([`files/${original.id}`]);
  const [copied] = (await ada.client.getList(copy.id)).attachments;
  expect((await ada.client.attachmentFile(copy.id, copied!.itemId, copied!.id)).size).toBe(40);
  await ada.client.deleteAttachment(copy.id, copied!.itemId, copied!.id);
  await server.removeDeletedFiles();
  expect(await server.storedFiles()).toEqual([]);
  expect(await server.rowsIn("attachments")).toBe(0);
});

test("cleanup removes the files of deleted items, lists and accounts, many at a time", async () => {
  storage = { storageBytes: 10_000, trialStorageBytes: 10_000 };
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const other = await ada.client.createItem(list.id, { id: ada.client.newId(), name: "Hotel" });
  for (let index = 0; index < 5; index += 1) {
    await ada.client.addAttachment(list.id, item.id, {
      id: ada.client.newId(),
      name: `${index}.png`,
      file: file(1),
    });
  }
  await ada.client.addAttachment(list.id, other.id, {
    id: ada.client.newId(),
    name: "booking.pdf",
    file: file(1),
  });
  await ada.client.deleteItem(list.id, item.id);
  await server.removeDeletedFiles({ perRound: 2 });
  expect(await server.storedFiles()).toHaveLength(1);
  const grace = await signedIn("grace@example.com");
  const trip = await itemIn(grace.client);
  await grace.client.addAttachment(trip.list.id, trip.item.id, {
    id: grace.client.newId(),
    name: "passport.png",
    file: file(1),
  });
  await ada.client.deleteList(list.id);
  await grace.client.deleteAccount();
  await server.removeDeletedFiles();
  expect(await server.storedFiles()).toEqual([]);
  expect(await server.rowsIn("attachments")).toBe(0);
});

test("ATT-5: a PNG's preview is a WebP made from the stored file once, then kept beside it", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const photo = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "photo.png",
    file: png(),
  });
  expect(await server.storedFiles()).toEqual([`files/${photo.id}`]);
  const thumbnail = await ada.client.attachmentThumbnail(list.id, item.id, photo.id);
  const header = new TextDecoder().decode(new Uint8Array(await thumbnail.arrayBuffer()));
  expect(header.slice(0, 4)).toBe("RIFF");
  expect(header.slice(8, 12)).toBe("WEBP");
  const headers = ada.lastResponse().headers;
  expect(headers.get("content-type")).toBe("image/webp");
  expect(headers.get("content-length")).toBe(String(thumbnail.size));
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("content-security-policy")).toBe("sandbox; default-src 'none'");
  expect(headers.get("cache-control")).toMatch(/^private,/);
  expect(await server.storedFiles()).toEqual([`files/${photo.id}`, `files/${photo.id}.thumb`]);
  const again = await ada.client.attachmentThumbnail(list.id, item.id, photo.id);
  expect(new Uint8Array(await again.arrayBuffer())).toEqual(
    new Uint8Array(await thumbnail.arrayBuffer()),
  );
});

test("ATT-5: an image over the preview cap, or one that can't be read, keeps its upload and has no preview", async () => {
  storage = { ...storage, thumbnailBytes: onePixelPng.byteLength - 1 };
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const large = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "large.png",
    file: png(),
  });
  const broken = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "broken.png",
    file: file(8),
  });
  for (const attachment of [large, broken]) {
    await rejectsWith(
      ada.client.attachmentThumbnail(list.id, item.id, attachment.id),
      404,
      "attachment_not_found",
    );
    const bytes = await ada.client.attachmentFile(list.id, item.id, attachment.id);
    expect(bytes.size).toBe(attachment.size);
  }
  expect((await ada.client.getList(list.id)).attachments).toEqual([large, broken]);
  expect(await server.storedFiles()).toEqual([`files/${large.id}`, `files/${broken.id}`].sort());
});

test("ATT-5, ATT-7: cleanup removes a preview with its file, and keeps it while a copy uses the file", async () => {
  const ada = await signedIn("ada@example.com");
  const { list, item } = await itemIn(ada.client);
  const photo = await ada.client.addAttachment(list.id, item.id, {
    id: ada.client.newId(),
    name: "photo.png",
    file: png(),
  });
  await ada.client.attachmentThumbnail(list.id, item.id, photo.id);
  const copy = await ada.client.duplicateList(list.id, {
    id: ada.client.newId(),
    name: "Trip Copy",
  });
  const [copied] = (await ada.client.getList(copy.id)).attachments;
  await ada.client.deleteAttachment(list.id, item.id, photo.id);
  await server.removeDeletedFiles();
  expect(await server.storedFiles()).toEqual([`files/${photo.id}`, `files/${photo.id}.thumb`]);
  expect(
    (await ada.client.attachmentThumbnail(copy.id, copied!.itemId, copied!.id)).size,
  ).toBeGreaterThan(0);
  await ada.client.deleteAttachment(copy.id, copied!.itemId, copied!.id);
  await server.removeDeletedFiles();
  expect(await server.storedFiles()).toEqual([]);
});
