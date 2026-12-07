import type { OldStores } from "./stores.ts";

export interface ImportReport {
  readonly adjusted: number;
  readonly leftBehind: number;
}

export type FoundOldData<Payload, Summary> =
  | { readonly kind: "none" }
  | { readonly kind: "waiting"; readonly stores: OldStores; readonly summary: Summary }
  | {
      readonly kind: "ready";
      readonly payload: Payload;
      readonly summary: Summary;
      readonly report: ImportReport;
      readonly olderLater: boolean;
    };

export function foundOldData<Payload, Summary>(
  stores: OldStores,
  current: { payload: Payload; summary: Summary; report: ImportReport; empty: boolean },
): FoundOldData<Payload, Summary> {
  const { payload, summary, report, empty } = current;
  if (stores === "unknown") return { kind: "waiting", stores, summary };
  if (empty) return stores === "current" ? { kind: "none" } : { kind: "waiting", stores, summary };
  return { kind: "ready", payload, summary, report, olderLater: stores === "current-and-older" };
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
    return { opens: answer === "seen" ? null : "receipt", screen: "receipt", row: "imported" };
  }
  if (found === "none") return nothing;
  const state = found === "ready" ? "offer" : "waiting";
  return { opens: answer === null ? state : null, screen: state, row: state };
}
