import type { OldStores } from "./stores.ts";

export interface ImportReport {
  readonly adjusted: number;
  readonly leftBehind: number;
}

export interface OldDataChecked {
  readonly result: "no_file" | "empty" | "ready" | "waiting";
  readonly currentStore: "missing" | "empty" | "has_data";
  readonly olderStore: "has_data" | "none";
  readonly stores: OldStores | "not_read";
}

export type FoundOldData<Payload, Summary> =
  | { readonly kind: "none"; readonly checked: OldDataChecked }
  | {
      readonly kind: "waiting";
      readonly stores: OldStores;
      readonly summary: Summary | null;
      readonly checked: OldDataChecked;
    }
  | ReadyOldData<Payload, Summary>;

export interface ReadyOldData<Payload, Summary> {
  readonly kind: "ready";
  readonly payload: Payload;
  readonly summary: Summary;
  readonly report: ImportReport;
  readonly olderLater: boolean;
  readonly checked: OldDataChecked;
}

export function noOldDatabase(olderStoreHasData: boolean): FoundOldData<never, never> {
  if (olderStoreHasData) {
    return {
      kind: "waiting",
      stores: "current-and-older",
      summary: null,
      checked: {
        result: "waiting",
        currentStore: "missing",
        olderStore: "has_data",
        stores: "not_read",
      },
    };
  }
  return {
    kind: "none",
    checked: { result: "no_file", currentStore: "missing", olderStore: "none", stores: "not_read" },
  };
}

export function foundOldData<Payload, Summary>(
  stores: OldStores,
  current: {
    payload: Payload;
    summary: Summary;
    report: ImportReport;
    empty: boolean;
    olderStoreHasData: boolean;
  },
): FoundOldData<Payload, Summary> {
  const { payload, summary, report, empty, olderStoreHasData } = current;
  const checked = (result: OldDataChecked["result"]): OldDataChecked => ({
    result,
    currentStore: empty ? "empty" : "has_data",
    olderStore: olderStoreHasData ? "has_data" : "none",
    stores,
  });
  const waiting = { kind: "waiting", stores, summary: empty ? null : summary } as const;
  if (stores === "unknown") return { ...waiting, checked: checked("waiting") };
  if (empty) {
    return stores === "current"
      ? { kind: "none", checked: checked("empty") }
      : { ...waiting, checked: checked("waiting") };
  }
  return {
    kind: "ready",
    payload,
    summary,
    report,
    olderLater: stores === "current-and-older",
    checked: checked("ready"),
  };
}

export type ImportAnswer = "not-now" | "seen";

export type ImportScreenState = "offer" | "waiting" | "receipt";

export interface ImportOffer {
  readonly opens: ImportScreenState | null;
  readonly screen: ImportScreenState | null;
  readonly row: "offer" | "waiting" | "imported" | null;
}

const nothing: ImportOffer = { opens: null, screen: null, row: null };

const settingsRowDays = 30;
const dayMs = 24 * 60 * 60 * 1000;

function settingsRowShown(from: string, now: Date) {
  const since = now.getTime() - Date.parse(from);
  return Number.isNaN(since) || since < settingsRowDays * dayMs;
}

export function importOffer({
  found,
  importedAt,
  answer,
  firstOpenedAt,
  now,
}: {
  found: FoundOldData<unknown, unknown>["kind"] | undefined;
  importedAt: string | null | undefined;
  answer: ImportAnswer | null | undefined;
  firstOpenedAt: string | undefined;
  now: Date;
}): ImportOffer {
  if (
    found === undefined ||
    importedAt === undefined ||
    answer === undefined ||
    firstOpenedAt === undefined
  )
    return nothing;
  if (importedAt !== null) {
    const row = settingsRowShown(importedAt, now) ? "imported" : null;
    if (found === "none") return { opens: null, screen: null, row };
    return { opens: answer === null ? "receipt" : null, screen: "receipt", row };
  }
  if (found === "none") return nothing;
  const state = found === "ready" ? "offer" : "waiting";
  return {
    opens: answer === null ? state : null,
    screen: state,
    row: settingsRowShown(firstOpenedAt, now) ? state : null,
  };
}
