import { useUpdateListPreferences } from "@tastik/client";
import { itemSorts, type ListPreferences } from "@tastik/contracts";
import { View } from "react-native";
import { SwitchRow, useLanguage } from "../../ui/index.ts";
import { SortSheet } from "../lists/sort-sheet.tsx";

export function ListViewSheet({
  listId,
  preferences,
  open,
  onClose,
}: {
  listId: string;
  preferences: ListPreferences;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const updatePreferences = useUpdateListPreferences();
  const change = (changes: Partial<ListPreferences>) =>
    updatePreferences.mutate({ listId, changes });
  return (
    <SortSheet
      open={open}
      title={t("list.view")}
      options={itemSorts}
      sort={preferences.itemSort}
      onChange={(itemSort) => change({ itemSort })}
      onClose={onClose}
    >
      <View className="px-2">
        <SwitchRow
          label={t("list.showCompleted")}
          value={preferences.showCompleted}
          onChange={(showCompleted) => change({ showCompleted })}
        />
      </View>
    </SortSheet>
  );
}
