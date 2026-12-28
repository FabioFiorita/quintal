import { View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";

export function LineCounts({ additions, deletions }: { additions: number; deletions: number }) {
  const { format } = useCounts();
  return (
    <View layout="row" gap="small">
      <Words size="tiny" face="mono" tone="added">{`+${format(additions)}`}</Words>
      <Words size="tiny" face="mono" tone="removed">{`-${format(deletions)}`}</Words>
    </View>
  );
}
