import type { AccountPreferences, ListPreferences } from "./schemas.ts";

export const listKinds = ["simple", "stepper", "calculator", "kanban", "multi"] as const;
export const itemKinds = ["simple", "stepper", "calculator", "kanban"] as const;

export const listIcons = [
  "list",
  "cart",
  "luggage",
  "house",
  "gift",
  "utensils",
  "book",
  "briefcase",
  "heart",
  "star",
  "plane",
  "wrench",
  "dumbbell",
  "paw",
  "car",
  "sprout",
] as const;
export const listColors = [
  "stone",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "sky",
  "blue",
  "violet",
  "pink",
] as const;
export const listSorts = ["created", "updated", "name"] as const;
export const itemSorts = ["manual", "created", "updated", "name"] as const;
export const roles = ["owner", "editor"] as const;

export type ListKind = (typeof listKinds)[number];
export type ListIcon = (typeof listIcons)[number];
export type ListColor = (typeof listColors)[number];
export type ListSort = (typeof listSorts)[number];
export type ItemSort = (typeof itemSorts)[number];
export type ItemKind = (typeof itemKinds)[number];
export type Role = (typeof roles)[number];

export const limits = {
  nameLength: 120,
  listsPerAccount: 1_000,
  itemsPerList: 5_000,
  count: 1_000_000,
  step: 1_000,
  notesLength: 10_000,
  tagsPerList: 100,
  searchResults: 50,
  searchLength: { min: 3, max: 100 },
  urlLength: 2_048,
  amount: 1_000_000_000,
  collaboratorsPerList: 20,
  attachmentBytes: 25 * 1024 * 1024,
  thumbnailBytes: 20 * 1024 * 1024,
  attachmentNameLength: 255,
  storageBytes: 5_000_000_000,
  trialStorageBytes: 500_000_000,
  aiRequestsPerMonth: 100,
  smartAddNoteLength: 4_000,
  smartAddItems: 50,
  descriptionLength: 500,
  describedItems: { min: 4, max: 12 },
  draftedItems: 50,
  replyLength: 300,
  suggestions: 3,
  suggestionLength: 40,
  organizedItems: 500,
  organizedPerRequest: 50,
  importedItems: 20_000,
} as const;

export const itemFields = {
  simple: ["done"],
  stepper: ["done", "count", "step"],
  calculator: ["done", "count", "amount"],
  kanban: ["stage"],
} as const satisfies Record<ItemKind, readonly string[]>;

export const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text) && URL.canParse(text);

export function linkHost(url: string): string {
  return URL.canParse(url) ? new URL(url).host.replace(/^www\./, "") : url;
}

export function firstNoteLine(notes: string): string | undefined {
  return notes
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line !== "");
}

export const newItemDefaults = {
  simple: { done: false },
  stepper: { done: false, count: 1, step: 1 },
  calculator: { done: false, count: 1, amount: 0 },
  kanban: { stage: "todo" },
} as const;

export const listsErrorCodes = [
  "invalid_input",
  "list_not_found",
  "item_not_found",
  "item_kind_not_allowed",
  "list_limit_reached",
  "item_limit_reached",
  "id_taken",
  "item_changed",
  "tag_not_found",
  "tag_name_taken",
  "tag_limit_reached",
  "forbidden",
  "email_not_verified",
  "invitation_not_found",
  "collaborator_not_found",
  "already_on_list",
  "collaborator_limit_reached",
  "attachment_not_found",
  "file_too_large",
  "storage_limit_exceeded",
  "owner_subscription_required",
  "starter_list_made",
] as const;

export type ListsErrorCode = (typeof listsErrorCodes)[number];

export const versionedItemFields = [
  "name",
  "notes",
  "url",
  "tagId",
  "kind",
  "step",
  "amount",
] as const;

export const newListDefaults = {
  icon: "list",
  color: "stone",
  hideCheckboxes: false,
} as const satisfies { icon: ListIcon; color: ListColor; hideCheckboxes: boolean };

export function changesListAppearance(
  input: { icon?: ListIcon | undefined; color?: ListColor | undefined },
  original: { icon: ListIcon; color: ListColor } = newListDefaults,
) {
  return (
    (input.icon !== undefined && input.icon !== original.icon) ||
    (input.color !== undefined && input.color !== original.color)
  );
}

export function listSettingsFor(kind: ListKind) {
  return {
    hideCheckboxes: kind !== "kanban",
    showTotal: kind === "calculator" || kind === "multi",
    showsTotalWhenNew: kind === "calculator",
  };
}

export const newListPreferences = {
  showCompleted: true,
  itemSort: { by: "manual", ascending: true },
} as const satisfies ListPreferences;

export const newAccountPreferences = {
  listSort: { by: "created", ascending: false },
  lastListId: null,
} as const satisfies AccountPreferences;

export function isV4FreeKind(kind: ListKind) {
  return kind === "simple" || kind === "stepper";
}
