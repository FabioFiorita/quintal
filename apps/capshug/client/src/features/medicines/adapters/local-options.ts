import type { CatalogEntry } from "@capshug/server/domain";
import type { LocalAccountOptions } from "@quintal/auth/client/local";
import type { LocalSubscriptionOptions } from "@quintal/subscriptions/client/local";

export interface CapshugClientSources {
  now(): string;
  newId(): string;
  timeZone(): string;
}

export interface LocalCapshugClientOptions
  extends
    Partial<Omit<CapshugClientSources, "newId">>,
    Pick<CapshugClientSources, "newId">,
    LocalAccountOptions,
    LocalSubscriptionOptions {
  readonly catalog?: readonly CatalogEntry[];
  readonly language?: () => string;
}

export interface DraftModelControls {
  answer(...readings: unknown[]): void;
  limitTo(monthlyLimit: number): void;
  breakDown(broken: boolean): void;
}

export interface ChapterModelControls {
  answer(...writings: unknown[]): void;
  breakDown(broken: boolean): void;
}
