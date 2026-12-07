import { useLocalSearchParams } from "expo-router";
import { ListDetailScreen } from "../../../features/list/screen.tsx";
import { ListsBeside } from "../../../features/lists/beside.tsx";

export default function ListRoute() {
  const { listId, tag, started } = useLocalSearchParams<{
    listId: string;
    tag?: string;
    started?: string;
  }>();
  return (
    <ListsBeside openListId={listId}>
      <ListDetailScreen listId={listId} tagId={tag} started={started === "1"} />
    </ListsBeside>
  );
}
