import type { AiPermission } from "@quintal/ai/client";
import { dayAndMonth } from "@quintal/i18n/days";
import { useMutation, useMutationState } from "@tanstack/react-query";
import {
  editsNotSaved,
  isDone,
  itemsToOrganize,
  limits,
  linkHost,
  organizeParts,
  savedChanges,
  undoingEdits,
  type ListDetail,
  type OrganizedItems,
  type OrganizeItems,
} from "@tastik/contracts";
import { numbers, type Locale, type Translate } from "@tastik/i18n";
import { useState } from "react";
import type { TastikClient } from "../../client.ts";
import { refusal, refusedWith, TastikOfflineError, useTastikClient } from "../../product.ts";
import { bulkItemsMutationOptions, type BulkItemsVariables } from "./bulk-items.ts";
import { showsItsOwnFailure } from "./change-failure.ts";
import { itemChange } from "./keys.ts";

type OrganizedChange = OrganizedItems["changes"][number];

interface AcceptedChanges extends BulkItemsVariables {
  readonly accepted: readonly OrganizedChange[];
}

export interface Organized {
  readonly at: number;
  readonly saved: OrganizedChange[];
  readonly left: number;
}

const organizedChange = {
  ...showsItsOwnFailure,
  mutationKey: [...itemChange.mutationKey, "organize"],
  gcTime: Infinity,
} as const;

export function organizeRun(detail: Pick<ListDetail, "items" | "tags">, itemId?: string) {
  const found = itemsToOrganize(
    detail,
    itemId === undefined ? undefined : { scope: "item", itemId },
  );
  const items = found.slice(0, limits.organizedItems);
  return {
    items,
    requests: organizeParts(items).length,
    onlyFirst: found.length > items.length,
  };
}

export function organizeProblem(t: Translate, locale: Locale, error: unknown, requests: number) {
  const body = refusal(error);
  if (requests > 1 && body?.error === "ai_limit_reached") {
    return t("organize.notEnough", {
      requests: numbers(locale)(requests),
      date: dayAndMonth(locale, body.resetsAt),
    });
  }
  return body || error instanceof TastikOfflineError ? undefined : t("organize.failed");
}

export function alreadyOrganized(t: Translate, list: ListDetail, asked: number, itemId?: string) {
  const whole = itemId === undefined;
  return {
    title: t(whole ? "organize.allFine" : "organize.itemFine"),
    details: [
      ...(asked === 0 ? [t("organize.noRequest")] : []),
      ...(whole && list.items.some(isDone) ? [t("organize.completedStay")] : []),
    ],
  };
}

function resultOf(detail: ListDetail, accepted: readonly OrganizedChange[]) {
  const saved = savedChanges(detail, accepted);
  return { saved, left: accepted.length - saved.length };
}

function acceptOptions(client: TastikClient) {
  const { mutationFn, onMutate, onSuccess, onError, ...options } = bulkItemsMutationOptions(client);
  return { ...options, ...organizedChange, mutationFn, onMutate, onSuccess, onError };
}

export function useOrganizing(detail: ListDetail, itemId?: string) {
  const client = useTastikClient();
  const [run] = useState(() => organizeRun(detail, itemId));
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const reading = useMutation({
    mutationFn: (permission: AiPermission) =>
      client.organizeItems(detail.id, chosenItems(), permission),
    retry: false,
    networkMode: "always",
  });
  const accepting = useMutation(acceptOptions(client));
  const changes = reading.data?.changes ?? [];
  const unread = reading.data?.unread ?? 0;
  const accepted = changes.filter(({ edit }) => !left.has(edit.id));
  const rows = changes.map(({ before, edit }) => ({
    id: edit.id,
    before: before.name,
    name: edit.name ?? before.name,
    renamed: edit.name !== undefined,
    notes: edit.notes,
    host: edit.url ? linkHost(edit.url) : undefined,
    tag: detail.tags.find(({ id }) => id === edit.tagId)?.name,
    kept: !left.has(edit.id),
    toggle: () => toggle(edit.id),
  }));

  function chosenItems(): OrganizeItems {
    return itemId === undefined
      ? { scope: "list", itemIds: run.items.map((item) => item.id) }
      : { scope: "item", itemId };
  }

  function toggle(changedId: string) {
    const next = new Set(left);
    if (!next.delete(changedId)) next.add(changedId);
    setLeft(next);
  }

  function accept(onSaved: (organized: Omit<Organized, "at">) => void) {
    if (accepted.length === 0 || accepting.isPending) return;
    const variables: AcceptedChanges = {
      listId: detail.id,
      change: { action: "edit", edits: accepted.map(({ edit }) => edit) },
      accepted,
    };
    accepting.mutate(variables, { onSuccess: (saved) => onSaved(resultOf(saved, accepted)) });
  }

  return {
    ...run,
    read: (permission: AiPermission) => reading.mutate(permission),
    readingError: reading.error,
    limitReached: refusedWith(reading.error, "ai_limit_reached"),
    nothingToChange:
      run.items.length === 0 || (reading.isSuccess && changes.length === 0 && unread === 0),
    rows: reading.data && rows,
    unread,
    accepted: accepted.length,
    accept,
    accepting: accepting.isPending,
    acceptingError: accepting.error,
  };
}

export type OrganizedRow = NonNullable<ReturnType<typeof useOrganizing>["rows"]>[number];

export function useLastOrganized(listId: string) {
  const [since, setSince] = useState(() => Date.now());
  const last = useMutationState({
    filters: { mutationKey: organizedChange.mutationKey, status: "success" },
    select: ({ state }): (Organized & { listId: string }) | undefined => {
      const { accepted, listId: changedId } = state.variables as AcceptedChanges;
      return {
        at: state.submittedAt,
        listId: changedId,
        ...resultOf(state.data as ListDetail, accepted),
      };
    },
  }).findLast((organized) => organized?.listId === listId && organized.at >= since);
  return { last, dismiss: () => (last ? setSince(last.at + 1) : undefined) };
}

export function useUndoOrganized(listId: string) {
  const client = useTastikClient();
  const undoing = useMutation({ ...bulkItemsMutationOptions(client), ...showsItsOwnFailure });
  async function undo(saved: OrganizedChange[]) {
    const edits = undoingEdits(saved);
    const detail = await undoing.mutateAsync({ listId, change: { action: "edit", edits } });
    return editsNotSaved(detail, edits).length;
  }
  return { undo, undoing: undoing.isPending, error: undoing.error };
}
