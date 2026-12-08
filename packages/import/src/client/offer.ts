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
      readonly summary: Summary;
      readonly checked: OldDataChecked;
    }
  | {
      readonly kind: "ready";
      readonly payload: Payload;
      readonly summary: Summary;
      readonly report: ImportReport;
      readonly olderLater: boolean;
      readonly checked: OldDataChecked;
    };

export function noOldDatabase(olderStoreHasData: boolean): FoundOldData<never, never> {
  return {
    kind: "none",
    checked: {
      result: "no_file",
      currentStore: "missing",
      olderStore: olderStoreHasData ? "has_data" : "none",
      stores: "not_read",
    },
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
  if (stores === "unknown")
    return { kind: "waiting", stores, summary, checked: checked("waiting") };
  if (empty) {
    return stores === "current"
      ? { kind: "none", checked: checked("empty") }
      : { kind: "waiting", stores, summary, checked: checked("waiting") };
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

export function importOffer({
  found,
  imported,
  answer,
}: {
  found: FoundOldData<unknown, unknown>["kind"] | undefined;
  imported: boolean | undefined;
  answer: ImportAnswer | null | undefined;
}): ImportOffer {
  if (found === undefined || imported === undefined || answer === undefined) return nothing;
  if (imported) {
    if (found === "none") return { opens: null, screen: null, row: "imported" };
    return { opens: answer === null ? "receipt" : null, screen: "receipt", row: "imported" };
  }
  if (found === "none") return nothing;
  const state = found === "ready" ? "offer" : "waiting";
  return { opens: answer === null ? state : null, screen: state, row: state };
}
