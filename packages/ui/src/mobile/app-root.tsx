import { ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { useWindowBackground } from "../ui/hooks/use-window-background.ts";
import { KeyboardTracking, placeInWindow } from "./keyboard-screen.tsx";
import { rememberTouch } from "./last-touch.ts";
import { useNavigationTheme } from "./stack-options.tsx";

const Root = withUniwind(GestureHandlerRootView);

export function AppRoot({ children }: { children: ReactNode }) {
  const theme = useNavigationTheme();
  useWindowBackground(theme.colors.background);
  return (
    <Root
      className="flex-1 bg-background"
      onTouchStartCapture={(event) => rememberTouch(event, placeInWindow)}
    >
      <KeyboardTracking>
        <StatusBar style="auto" />
        <ThemeProvider value={theme}>{children}</ThemeProvider>
      </KeyboardTracking>
    </Root>
  );
}
