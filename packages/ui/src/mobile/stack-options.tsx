import {
  DarkTheme,
  DefaultTheme,
  type NativeStackNavigationOptions,
  type Theme,
} from "expo-router";
import type { ReactElement } from "react";
import { Platform } from "react-native";
import { ScopedVariables, useCSSVariable, useUniwind } from "uniwind";
import { useGoBack } from "./first-screen-under.tsx";
import { IconButton } from "./icon-button.tsx";
import {
  navigationTheme,
  sheetOptions,
  sheetSurface,
  sheetVariables,
  stackOptions,
  type Device,
  type NavigationColors,
} from "./navigation.ts";

export function currentDevice(): Device {
  return { platform: Platform.OS, version: Platform.Version };
}

function useNavigationColors(): { dark: boolean; colors: NavigationColors } {
  const { theme } = useUniwind();
  const [background, foreground, card, border, selected] = useCSSVariable([
    "--color-background",
    "--color-foreground",
    "--color-card",
    "--color-border",
    "--color-selected",
  ]).map((value) => (typeof value === "string" ? value : undefined));
  return { dark: theme === "dark", colors: { background, foreground, card, border, selected } };
}

export function useNavigationTheme(): Theme {
  const { dark, colors } = useNavigationColors();
  return navigationTheme({ dark, colors, base: dark ? DarkTheme : DefaultTheme });
}

export function useStackOptions({
  headingFont,
}: {
  headingFont: string;
}): NativeStackNavigationOptions {
  const { colors } = useNavigationColors();
  return stackOptions({ headingFont, colors, device: currentDevice() });
}

function CloseSheet({ label }: { label: string }) {
  const close = useGoBack();
  return <IconButton icon="close" label={label} onPress={close} />;
}

function SheetSurface({ sheet, children }: { sheet: boolean; children: ReactElement }) {
  const surface = sheetSurface(useNavigationColors());
  if (!sheet) return children;
  return <ScopedVariables variables={sheetVariables(surface)}>{children}</ScopedVariables>;
}

function sheetLayout({
  options,
  children,
}: {
  options: NativeStackNavigationOptions;
  children: ReactElement;
}) {
  return <SheetSurface sheet={options.presentation === "modal"}>{children}</SheetSurface>;
}

export function useSheets({ closeLabel }: { closeLabel: string }) {
  const surface = sheetSurface(useNavigationColors());
  return {
    screenLayout: sheetLayout,
    sheet: (title: string) =>
      sheetOptions({
        title,
        surface,
        close: () => <CloseSheet label={closeLabel} />,
        device: currentDevice(),
      }),
  };
}
