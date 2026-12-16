import { useLocalSearchParams } from "expo-router";
import { NewItemScreen } from "../../../features/edit-item/screen.tsx";

export default function NewItemRoute() {
  const { listId, name, tagId, amount } = useLocalSearchParams<{
    listId: string;
    name?: string;
    amount?: string;
    tagId?: string;
  }>();
  return <NewItemScreen listId={listId} name={name} amount={amount} tagId={tagId} />;
}
