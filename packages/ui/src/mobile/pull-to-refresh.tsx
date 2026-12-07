import { useState } from "react";
import { RefreshControl } from "react-native";
import { useCSSVariable } from "uniwind";

export function usePullToRefresh(refresh: (() => Promise<unknown>) | undefined) {
  const [refreshing, setRefreshing] = useState(false);
  const [primary, card] = useCSSVariable(["--color-primary", "--color-card"]);
  if (refresh === undefined) return undefined;
  const spinner = typeof primary === "string" ? primary : undefined;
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
      progressBackgroundColor={typeof card === "string" ? card : undefined}
    />
  );
}
