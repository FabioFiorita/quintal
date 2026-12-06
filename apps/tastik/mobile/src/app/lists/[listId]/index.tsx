import { useLocalSearchParams } from "expo-router";
import { ListDetailScreen } from "../../../features/list/screen.tsx";

export default function ListRoute() {
  const { listId, tag } = useLocalSearchParams<{ listId: string; tag?: string }>();
  return <ListDetailScreen key={listId} listId={listId} tagId={tag} />;
}
