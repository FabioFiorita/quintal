import { useLastDeletedItem } from "@tastik/client";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Button, Text, useAt, useLanguage } from "../../ui/index.ts";

export const noteFor = 10_000;

export function UndoNote({
  text,
  undoing = false,
  onUndo,
  children,
}: {
  text: string;
  undoing?: boolean;
  onUndo: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row flex-wrap self-center items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-border bg-card pl-4 pr-1 py-1"
    >
      <Text variant="quiet">{text}</Text>
      <View className="flex-row gap-1">
        {children}
        <Button
          size="compact"
          kind="secondary"
          label={t("list.undo")}
          disabled={undoing}
          onPress={onUndo}
        />
      </View>
    </View>
  );
}

export function DeletedNote({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const deleted = useLastDeletedItem(listId, noteFor);
  useAt(deleted?.until ?? null, () => deleted?.dismiss());
  if (!deleted) return null;
  return <UndoNote text={t("list.itemDeleted")} onUndo={deleted.undo} />;
}
