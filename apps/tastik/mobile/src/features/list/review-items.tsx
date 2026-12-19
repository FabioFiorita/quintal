import { useCreateItem, useIsOffline } from "@tastik/client";
import { limits, type CreateItem, type Item } from "@tastik/contracts";
import { amountInput, numbers } from "@tastik/i18n";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Button, IconButton, Sheet, Text, TextField, useLanguage } from "../../ui/index.ts";
import { changeProblem, parseAmount, parseQuantity, validName } from "../lists/problems.ts";

export type Review = { note: string; items: CreateItem[]; fallback: boolean; cut: boolean };
type Row = { item: CreateItem; name: string; value: string };

function corrected({ item, name, value }: Row) {
  const valid = validName(name);
  if (!valid) return;
  const result = { ...item, name: valid };
  if (item.kind === "calculator") {
    const amount = parseAmount(value);
    return amount === undefined ? undefined : { ...result, amount };
  }
  if (item.kind === "stepper") {
    const count = parseQuantity(value, { min: 0, max: limits.count });
    return count === undefined ? undefined : { ...result, count };
  }
  return result;
}

export function ReviewItems({
  listId,
  review,
  onCancel,
  onSaved,
  onPause,
  undo,
}: {
  listId: string;
  review: Review;
  onCancel: () => void;
  onSaved: (items: Item[], confirmed: boolean) => void;
  onPause: () => void;
  undo: (items: Item[], complete: () => void) => void;
}) {
  const { t, locale } = useLanguage();
  const confirmed = useRef(true);
  const create = useCreateItem((inserted) => {
    if (!inserted) confirmed.current = false;
  });
  const offline = useIsOffline();
  const [rows, setRows] = useState(() =>
    review.items.map((item) => ({
      item,
      name: item.name,
      value:
        item.kind === "calculator"
          ? amountInput(item.amount ?? 0, locale)
          : String(item.count ?? 1).replace(".", locale === "pt-BR" ? "," : "."),
    })),
  );
  const [saved, setSaved] = useState<Item[]>([]);
  const [paused, pause] = useState<"review" | "resume" | "undo">("review");
  const [problem, warn] = useState<string>();
  const [busy, lock] = useState(false);
  const parsed = rows.map(corrected);
  const valid = parsed.every(Boolean);
  function edit(row: Row, change: Partial<Row>) {
    setRows(rows.map((entry) => (entry === row ? { ...row, ...change } : entry)));
  }
  function close() {
    if (busy) return;
    if (!saved.length) return onCancel();
    onPause();
    pause(confirmed.current ? "undo" : "resume");
  }
  function save() {
    if (busy || !valid || offline) return;
    lock(true);
    warn(undefined);
    function next(done: Item[]) {
      const item = parsed[done.length];
      if (!item) return onSaved(done, confirmed.current);
      create.mutate(
        { listId, item },
        {
          onSuccess: (added) => {
            const committed = [...done, added];
            setSaved(committed);
            next(committed);
          },
          onError: (error) => {
            warn(changeProblem(t, error));
            lock(false);
          },
        },
      );
    }
    next(saved);
  }
  if (paused !== "review")
    return (
      <View className="flex-row items-center justify-between gap-1">
        <Button size="compact" label={t("capture.resume")} onPress={() => pause("review")} />
        {paused === "undo" ? (
          <Button
            size="compact"
            kind="secondary"
            label={t("capture.undoBatch")}
            onPress={() => undo(saved, onCancel)}
          />
        ) : null}
      </View>
    );
  return (
    <Sheet open title={t("capture.review")} closeLabel={t("app.close")} onClose={close}>
      <View className="gap-3">
        {review.fallback ? <Text variant="quiet">{t("smartAdd.asOneItem")}</Text> : null}
        {review.cut ? (
          <Text variant="quiet">
            {t("capture.cut", { number: numbers(locale)(limits.smartAddItems) })}
          </Text>
        ) : null}
        {rows.map((row, index) => {
          const { item } = row;
          const numeric = item.kind === "stepper" || item.kind === "calculator";
          return (
            <View key={item.id} className="gap-1">
              {busy || index < saved.length ? (
                <Text>
                  {numeric ? row.value + " × " : ""}
                  {row.name}
                </Text>
              ) : (
                <View className="flex-row items-center gap-2">
                  {numeric ? (
                    <View className="w-20">
                      <TextField
                        label={
                          t(item.kind === "stepper" ? "capture.quantity" : "list.amountField") +
                          " " +
                          (index + 1)
                        }
                        hideLabel
                        keyboard="decimal"
                        value={row.value}
                        onChange={(value) => edit(row, { value })}
                      />
                    </View>
                  ) : null}
                  <View className="flex-1">
                    <TextField
                      label={t("capture.item") + " " + (index + 1)}
                      hideLabel
                      value={row.name}
                      onChange={(name) => edit(row, { name })}
                    />
                  </View>
                  {rows.length > saved.length + 1 ? (
                    <IconButton
                      icon="close"
                      label={t("capture.remove") + " " + row.name}
                      onPress={() => setRows(rows.filter((r) => r !== row))}
                    />
                  ) : null}
                </View>
              )}
              {item.notes ? <Text variant="quiet">{item.notes}</Text> : null}
              {item.url ? <Text variant="quiet">{item.url}</Text> : null}
            </View>
          );
        })}
        {saved.length > 0 && !busy ? <Text variant="quiet">{t("capture.partial")}</Text> : null}
        {problem ? <Text variant="error">{problem}</Text> : null}
        {!valid ? <Text variant="error">{t("capture.invalid")}</Text> : null}
        {offline ? <Text variant="quiet">{t("offline.needsConnection")}</Text> : null}
        <Button
          label={problem ? t("app.retry") : t("list.save")}
          disabled={!valid || busy || offline}
          loading={busy}
          onPress={save}
        />
      </View>
    </Sheet>
  );
}
