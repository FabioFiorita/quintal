import { useUndoOrganized, type Organized } from "@tastik/client";
import { organizeCounts } from "@tastik/i18n";
import { useState } from "react";
import { View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { changeProblem } from "../lists/problems.ts";

export function OrganizedNote({
  listId,
  organized: { saved, left },
  onDone,
}: {
  listId: string;
  organized: Organized;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const { undo, undoing, error } = useUndoOrganized(listId);
  const [notUndone, setNotUndone] = useState(0);
  const counted = organizeCounts(t, locale);
  const problem = changeProblem(t, error);
  const lines =
    notUndone > 0
      ? [counted("notUndone", notUndone)]
      : [
          ...(saved.length > 0 ? [counted("organized", saved.length)] : []),
          ...(left > 0 ? [counted("left", left)] : []),
        ];

  function undoAll() {
    undo(saved).then(
      (kept) => (kept === 0 ? onDone() : setNotUndone(kept)),
      () => undefined,
    );
  }

  return (
    <View className="gap-1">
      {problem ? <Text variant="error">{problem}</Text> : null}
      <View
        accessibilityLiveRegion="polite"
        className="max-w-full flex-row items-center gap-3 self-center rounded-2xl border border-border bg-card py-1 pr-1 pl-4"
      >
        <View className="shrink py-1">
          {lines.map((line) => (
            <Text key={line} variant="quiet">
              {line}
            </Text>
          ))}
        </View>
        {saved.length === 0 || notUndone > 0 ? (
          <Button size="compact" kind="secondary" label={t("app.close")} onPress={onDone} />
        ) : (
          <Button
            size="compact"
            kind="secondary"
            label={t("list.undoAdd")}
            loading={undoing}
            onPress={undoAll}
          />
        )}
      </View>
    </View>
  );
}
