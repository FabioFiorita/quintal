import { useState } from "react";
import { RefreshControl } from "react-native";
import { useThemeColors } from "./theme-colors.ts";

export function usePullToRefresh(refresh: (() => Promise<unknown>) | undefined) {
  const [refreshing, setRefreshing] = useState(false);
  const [spinner, card] = useThemeColors(["--color-primary", "--color-card"]);
  if (refresh === undefined) return undefined;
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void refresh()
          .catch(() => undefined)
          .finally(() => setRefreshing(false));
      }}
      tintColor={spinner}
      colors={spinner === undefined ? undefined : [spinner]}
      progressBackgroundColor={card}
    />
  );
}
