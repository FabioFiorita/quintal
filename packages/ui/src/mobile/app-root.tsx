import { ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { useNavigationTheme } from "./stack-options.tsx";

const Root = withUniwind(GestureHandlerRootView);

export function AppRoot({ children }: { children: ReactNode }) {
  return (
    <Root className="flex-1 bg-background">
      <StatusBar style="auto" />
      <ThemeProvider value={useNavigationTheme()}>{children}</ThemeProvider>
    </Root>
  );
}
