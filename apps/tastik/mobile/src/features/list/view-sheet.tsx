import { useUpdateList, useUpdateListPreferences } from "@tastik/client";
import {
  itemSorts,
  listSettingsFor,
  type ListDetail,
  type ListPreferences,
} from "@tastik/contracts";
import { View } from "react-native";
import { SwitchRow, Text, useLanguage } from "../../ui/index.ts";
import { changeProblem } from "../lists/problems.ts";
import { SortSheet } from "../lists/sort-sheet.tsx";

export function ListViewSheet({
  detail,
  open,
  onClose,
}: {
  detail: ListDetail;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const { id: listId, preferences } = detail;
  const update = useUpdateList();
  const problem = changeProblem(t, update.error);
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
        {detail.role === "owner" && listSettingsFor(detail.kind).showTotal ? (
          <SwitchRow
            label={t("editList.showTotal")}
            value={detail.showTotal}
            onChange={(showTotal) => update.mutate({ listId, changes: { showTotal } })}
          />
        ) : null}
        {problem ? <Text variant="error">{problem}</Text> : null}
      </View>
    </SortSheet>
  );
}
