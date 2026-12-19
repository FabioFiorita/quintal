import { useBulkItems, useQuickAdd } from "@tastik/client";
import { additionSnapshot, type CreateItem, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Button, Text, useLanguage, useRenderAgainAt } from "../../ui/index.ts";
import { changeProblem } from "../lists/problems.ts";

const noteFor = 10_000;

interface Batch<Draft> {
  readonly draft: Draft;
  readonly size: number;
  readonly saved: (Item | undefined)[];
}

export function useAdditions<Draft>(listId: string, onUndone: (draft: Draft) => void) {
  const waiting = useRef(new Map<string, Batch<Draft>>());
  const [last, setLast] = useState<{ items: Item[]; draft: Draft; until: number }>();
  const remove = useBulkItems();
  useRenderAgainAt(last?.until ?? null);

  const create = useQuickAdd(listId, (item, submitted) => {
    const batch = waiting.current.get(submitted.id);
    if (!batch) return;
    waiting.current.delete(submitted.id);
    batch.saved.push(item);
    if (batch.saved.length < batch.size) return;
    const items = batch.saved.filter((saved) => saved !== undefined);
    setLast(
      items.length === batch.size
        ? { items, draft: batch.draft, until: Date.now() + noteFor }
        : undefined,
    );
  });

  function add(items: readonly CreateItem[], draft: Draft, onSaved?: () => void) {
    const batch: Batch<Draft> = { draft, size: items.length, saved: [] };
    for (const item of items) {
      waiting.current.set(item.id, batch);
      create.mutate({ listId, item }, { onSuccess: onSaved });
    }
  }

  function undo() {
    if (!last || remove.isPending) return;
    setLast(undefined);
    remove.mutate(
      { listId, change: { action: "undoAdd", expected: last.items.map(additionSnapshot) } },
      { onSuccess: () => onUndone(last.draft) },
    );
  }

  const showing = last !== undefined && last.until > Date.now();
  const added = showing ? last.items : [];
  return { add, undo, added, undoing: remove.isPending, create };
}

export type Additions = Omit<ReturnType<typeof useAdditions>, "add">;

export function AddedNote({
  additions,
  onDetails,
}: {
  additions: Additions;
  onDetails: (itemId: string) => void;
}) {
  const { t, locale } = useLanguage();
  const { undo, added, undoing, create } = additions;
  const [first, ...others] = added;
  return (
    <>
      {create.failed ? (
        <View className="gap-1">
          <Text lines={1}>{create.failed.variables.item.name}</Text>
          <Text variant="error">{changeProblem(t, create.failed.error)}</Text>
          <View className="flex-row gap-2">
            <Button size="compact" label={t("app.retry")} onPress={create.retry} />
            <Button
              kind="secondary"
              size="compact"
              label={t("app.close")}
              onPress={create.dismiss}
            />
          </View>
        </View>
      ) : null}
      {first ? (
        <View
          accessibilityLiveRegion="polite"
          className="flex-row flex-wrap self-center items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-border bg-card pl-4 pr-1 py-1"
        >
          <Text variant="quiet">
            {others.length === 0
              ? t("list.added")
              : t("list.itemsAdded", { number: numbers(locale)(added.length) })}
          </Text>
          <View className="flex-row gap-1">
            {others.length === 0 ? (
              <Button
                size="compact"
                kind="secondary"
                label={t("list.addedDetails")}
                onPress={() => onDetails(first.id)}
              />
            ) : null}
            <Button
              size="compact"
              kind="secondary"
              label={t("list.undoAdd")}
              disabled={undoing}
              onPress={undo}
            />
          </View>
        </View>
      ) : null}
    </>
  );
}
