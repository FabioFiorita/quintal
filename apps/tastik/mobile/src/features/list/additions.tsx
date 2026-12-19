import { useBulkItems, useQuickAdd } from "@tastik/client";
import { additionSnapshot, type CreateItem, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Button, Text, useLanguage, useRenderAgainAt } from "../../ui/index.ts";
import { changeProblem } from "../lists/problems.ts";

const undoFor = 7000;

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
        ? { items, draft: batch.draft, until: Date.now() + undoFor }
        : undefined,
    );
  });

  function add(items: readonly CreateItem[], draft: Draft) {
    const batch: Batch<Draft> = { draft, size: items.length, saved: [] };
    for (const item of items) {
      waiting.current.set(item.id, batch);
      create.mutate({ listId, item });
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

  const undoable = last && last.until > Date.now() ? last.items.length : 0;
  return { add, undo, undoable, undoing: remove.isPending, create };
}

export type Additions = Omit<ReturnType<typeof useAdditions>, "add">;

export function AddedNote({ additions }: { additions: Additions }) {
  const { t, locale } = useLanguage();
  const { undo, undoable, undoing, create } = additions;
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
      {undoable > 0 ? (
        <View
          accessibilityLiveRegion="polite"
          className="flex-row self-center items-center gap-3 rounded-full border border-border bg-card pl-4 pr-1 py-1"
        >
          <Text variant="quiet">
            {undoable === 1
              ? t("list.itemAdded")
              : t("list.itemsAdded", { number: numbers(locale)(undoable) })}
          </Text>
          <Button
            size="compact"
            kind="secondary"
            label={t("list.undoAdd")}
            disabled={undoing}
            onPress={undo}
          />
        </View>
      ) : null}
    </>
  );
}
