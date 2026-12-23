import { useLocalSearchParams, useRouter } from "expo-router";
import { ListDetailScreen } from "../../../features/list/screen.tsx";
import { ListsBeside } from "../../../features/lists/beside.tsx";

export default function ListRoute() {
  const router = useRouter();
  const { listId, started, add } = useLocalSearchParams<{
    listId: string;
    started?: string;
    add?: string;
  }>();
  return (
    <ListsBeside openListId={listId}>
      <ListDetailScreen
        key={listId}
        listId={listId}
        started={started === "1"}
        adding={add === "1"}
        onAdding={() => router.setParams({ add: undefined })}
      />
    </ListsBeside>
  );
}
