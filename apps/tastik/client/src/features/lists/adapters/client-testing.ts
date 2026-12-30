import type { ListKind } from "@tastik/contracts";
import { test } from "vitest";
import type { TastikClient } from "../../../client.ts";

export interface TastikClientSources {
  now(): string;
  newId(): string;
  limits?: {
    listsPerAccount: number;
    itemsPerList: number;
    tagsPerList: number;
    searchResults: number;
    collaboratorsPerList?: number;
    attachmentBytes?: number;
    storageBytes?: number;
    trialStorageBytes?: number;
    aiRequestsPerMonth?: number;
  };
}

export const start = "2026-01-01T00:00:00.000Z";
export const later = "2026-01-01T00:00:05.000Z";
export const missing = "00000000-0000-4000-8000-999999999999";

export const onePixelPng = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  ),
  (character) => character.charCodeAt(0),
);

export const testLimits = {
  listsPerAccount: 5,
  itemsPerList: 5,
  tagsPerList: 3,
  searchResults: 50,
  collaboratorsPerList: 2,
};

export type FreshClient = (sources: TastikClientSources) => TastikClient | Promise<TastikClient>;

export function clientTest(freshClient: FreshClient) {
  return test
    .extend("clock", () => ({ now: start }))
    .extend("client", ({ clock }) => {
      let sequence = 0;
      return freshClient({
        limits: testLimits,
        now: () => clock.now,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
    })
    .extend(
      "listOf",
      ({ client }) =>
        (kind: ListKind) =>
          client.createList({ id: client.newId(), name: `A ${kind} list`, kind }),
    );
}

export type ClientTest = ReturnType<typeof clientTest>;
