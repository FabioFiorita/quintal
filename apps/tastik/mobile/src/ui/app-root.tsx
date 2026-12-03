import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";

const Root = withUniwind(GestureHandlerRootView);

export function AppRoot({ children }: { children: ReactNode }) {
  return (
    <Root className="flex-1 bg-background">
      <StatusBar style="auto" />
      {children}
    </Root>
  );
}
