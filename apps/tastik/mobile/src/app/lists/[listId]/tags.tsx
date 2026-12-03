import { useLocalSearchParams } from "expo-router";
import { TagsScreen } from "../../../features/tags/screen.tsx";

export default function TagsRoute() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  return <TagsScreen listId={listId} />;
}
