import { View } from "react-native";
import { StatusText } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";

export function LineCounts({ additions, deletions }: { additions: number; deletions: number }) {
  const { format } = useCounts();
  if (additions + deletions === 0) return null;
  return (
    <View className="flex-row items-center gap-2">
      <StatusText tone="added">{`+${format(additions)}`}</StatusText>
      <StatusText tone="removed">{`-${format(deletions)}`}</StatusText>
    </View>
  );
}
