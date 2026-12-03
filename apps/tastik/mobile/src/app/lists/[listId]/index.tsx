import { useLocalSearchParams } from "expo-router";
import { ListDetailScreen } from "../../../features/list/screen.tsx";

export default function ListRoute() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  return <ListDetailScreen listId={listId} />;
}
