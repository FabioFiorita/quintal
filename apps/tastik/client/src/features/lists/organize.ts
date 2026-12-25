import type { AiPermission } from "@quintal/ai/client";
import { useMutation, useMutationState } from "@tanstack/react-query";
import {
  editsNotSaved,
  itemsToOrganize,
  limits,
  organizeParts,
  savedChanges,
  undoingEdits,
  type ListDetail,
  type OrganizedItems,
  type OrganizeItems,
} from "@tastik/contracts";
import { useState } from "react";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../product.ts";
import { bulkItemsMutationOptions, type BulkItemsVariables } from "./bulk-items.ts";
import { showsItsOwnFailure } from "./change-failure.ts";
import { itemChange } from "./keys.ts";

export type OrganizedChange = OrganizedItems["changes"][number];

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
    mutationFn: (chosen: OrganizeItems) => client.organizeItems(detail.id, chosen),
    retry: false,
    networkMode: "always",
  });
  const accepting = useMutation(acceptOptions(client));
  const changes = reading.data?.changes ?? [];
  const accepted = changes.filter(({ edit }) => !left.has(edit.id));

  function read(_permission: AiPermission) {
    reading.mutate(
      itemId === undefined
        ? { scope: "list", itemIds: run.items.map((item) => item.id) }
        : { scope: "item", itemId },
    );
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
    read,
    readingError: reading.error,
    changes: reading.data?.changes,
    unread: reading.data?.unread ?? 0,
    accepted: accepted.length,
    isLeft: (changedId: string) => left.has(changedId),
    toggle,
    accept,
    accepting: accepting.isPending,
    acceptingError: accepting.error,
  };
}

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
