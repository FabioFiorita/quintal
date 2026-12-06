import { ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { useWindowBackground } from "../ui/hooks/use-window-background.ts";
import { KeyboardTracking } from "./keyboard-screen.tsx";
import { useNavigationTheme } from "./stack-options.tsx";

const Root = withUniwind(GestureHandlerRootView);

export function AppRoot({ children }: { children: ReactNode }) {
  const theme = useNavigationTheme();
  useWindowBackground(theme.colors.background);
  return (
    <Root className="flex-1 bg-background">
      <KeyboardTracking>
        <StatusBar style="auto" />
        <ThemeProvider value={theme}>{children}</ThemeProvider>
      </KeyboardTracking>
    </Root>
  );
}
