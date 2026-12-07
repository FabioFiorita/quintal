import { useLocalSearchParams } from "expo-router";
import { ListDetailScreen } from "../../../features/list/screen.tsx";

export default function ListRoute() {
  const { listId, tag, started } = useLocalSearchParams<{
    listId: string;
    tag?: string;
    started?: string;
  }>();
  return <ListDetailScreen listId={listId} tagId={tag} started={started === "1"} />;
}
