import type { NativeStackNavigationOptions, Theme } from "expo-router";

export interface NavigationColors {
  background?: string;
  foreground?: string;
  card?: string;
  border?: string;
  selected?: string;
}

export interface Device {
  platform: string;
  version: string | number;
}

export function liquidGlassHeader({ platform, version }: Device): boolean {
  return platform === "ios" && Number.parseInt(String(version), 10) >= 26;
}

export function stackOptions({
  headingFont,
  colors,
  device,
}: {
  headingFont: string;
  colors: NavigationColors;
  device: Device;
}): NativeStackNavigationOptions {
  const bar = device.platform === "ios" ? {} : { backgroundColor: colors.background };
  return {
    headerLargeTitle: true,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    headerStyle: bar,
    headerLargeStyle: bar,
    headerTintColor: colors.foreground,
    headerTitleStyle: { fontFamily: headingFont, color: colors.foreground },
    headerLargeTitleStyle: { fontFamily: headingFont, color: colors.foreground },
    contentStyle: { backgroundColor: colors.background },
  };
}

export function navigationTheme({
  dark,
  colors,
  base,
}: {
  dark: boolean;
  colors: NavigationColors;
  base: Theme;
}): Theme {
  return {
    ...base,
    dark,
    colors: {
      ...base.colors,
      primary: colors.selected ?? base.colors.primary,
      background: colors.background ?? base.colors.background,
      card: colors.background ?? base.colors.card,
      text: colors.foreground ?? base.colors.text,
      border: colors.border ?? base.colors.border,
    },
  };
}

export function sheetSurface({
  dark,
  colors,
}: {
  dark: boolean;
  colors: NavigationColors;
}): string | undefined {
  return dark ? colors.card : colors.background;
}

export function sheetVariables(surface: string | undefined): Record<string, string> {
  return surface ? { "--background": surface, "--color-background": surface } : {};
}

export type SheetHeight = "full" | "content";

export function sheetOptions({
  title,
  surface,
  close,
  device,
  height = "full",
}: {
  title: string;
  surface: string | undefined;
  close: NativeStackNavigationOptions["headerLeft"];
  device: Device;
  height?: SheetHeight;
}): NativeStackNavigationOptions {
  if (height === "content") {
    return {
      title,
      presentation: "formSheet",
      sheetAllowedDetents: "fitToContents",
      headerShown: false,
      contentStyle: { backgroundColor: surface },
    };
  }
  return {
    title,
    presentation: "modal",
    headerLargeTitle: false,
    headerLeft: close,
    ...(device.platform === "ios" ? {} : { headerStyle: { backgroundColor: surface } }),
    contentStyle: { backgroundColor: surface },
  };
}

export function keyboardOffset({
  device,
  headerHeight,
}: {
  device: Device;
  headerHeight: number | undefined;
}): number {
  if (liquidGlassHeader(device)) return 0;
  return headerHeight ?? 0;
}

export function headerOverlap({
  device,
  headerHeight,
}: {
  device: Device;
  headerHeight: number | undefined;
}): number {
  return liquidGlassHeader(device) ? (headerHeight ?? 0) : 0;
}
