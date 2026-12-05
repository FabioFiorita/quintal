import { AnvisaFileError, catalogChanges, readAnvisaFile } from "./anvisa-file.pure.ts";
import type { AnvisaCatalogStore } from "./store.ts";

export const anvisaFileUrl = "https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv";

export type AnvisaSyncOutcome =
  | { readonly kind: "unchanged" }
  | {
      readonly kind: "synced";
      readonly added: number;
      readonly changed: number;
      readonly removed: number;
      readonly rowCount: number;
    };

function conditionalHeaders(state: Awaited<ReturnType<AnvisaCatalogStore["syncState"]>>) {
  const headers = new Headers();
  if (state?.etag) headers.set("if-none-match", state.etag);
  if (state?.lastModified) headers.set("if-modified-since", state.lastModified);
  return headers;
}

function expectedBytes(response: Response) {
  const length = response.headers.get("content-length");
  return length === null || response.headers.has("content-encoding") ? null : Number(length);
}

export async function syncAnvisaCatalog(
  store: AnvisaCatalogStore,
  request: typeof fetch,
  now: string,
): Promise<AnvisaSyncOutcome> {
  const state = await store.syncState();
  const response = await request(anvisaFileUrl, { headers: conditionalHeaders(state) });
  if (response.status === 304) {
    await response.body?.cancel();
    return { kind: "unchanged" };
  }
  if (!response.ok || response.body === null) {
    await response.body?.cancel();
    throw new AnvisaFileError(`Anvisa answered ${response.status} for the medicines file.`);
  }
  const expected = expectedBytes(response);
  const file = await readAnvisaFile(response.body);
  if (expected !== null && file.bytes !== expected) {
    throw new AnvisaFileError(`The medicines file ended after ${file.bytes} of ${expected} bytes.`);
  }
  if (file.medicines.size === 0) {
    throw new AnvisaFileError("The medicines file lists no active medicine.");
  }
  const stored = await store.medicines();
  const changes = catalogChanges(stored, file.medicines);
  await store.applySync(changes, {
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
    syncedAt: now,
    rowCount: file.medicines.size,
  });
  const added = changes.upserts.filter(
    (medicine) => !stored.has(medicine.registrationNumber),
  ).length;
  return {
    kind: "synced",
    added,
    changed: changes.upserts.length - added,
    removed: changes.removals.length,
    rowCount: file.medicines.size,
  };
}
