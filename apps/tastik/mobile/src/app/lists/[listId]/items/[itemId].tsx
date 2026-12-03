import { useLocalSearchParams } from "expo-router";
import { EditItemScreen } from "../../../../features/edit-item/screen.tsx";

export default function EditItemRoute() {
  const { listId, itemId } = useLocalSearchParams<{ listId: string; itemId: string }>();
  return <EditItemScreen listId={listId} itemId={itemId} />;
}
