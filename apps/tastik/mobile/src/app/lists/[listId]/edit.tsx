import { useLocalSearchParams } from "expo-router";
import { EditListScreen } from "../../../features/edit-list/screen.tsx";

export default function EditListRoute() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  return <EditListScreen listId={listId} />;
}
