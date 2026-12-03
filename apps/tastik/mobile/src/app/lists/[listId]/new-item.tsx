import { useLocalSearchParams } from "expo-router";
import { NewItemScreen } from "../../../features/edit-item/screen.tsx";

export default function NewItemRoute() {
  const { listId, name, tagId } = useLocalSearchParams<{
    listId: string;
    name?: string;
    tagId?: string;
  }>();
  return <NewItemScreen listId={listId} name={name} tagId={tagId} />;
}
