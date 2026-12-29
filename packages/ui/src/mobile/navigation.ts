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
  tablet?: boolean;
}

function liquidGlassHeader({ platform, version }: Device): boolean {
  return platform === "ios" && Number.parseInt(String(version), 10) >= 26;
}

export function fullScreenBackSwipe(device: Device): boolean {
  return liquidGlassHeader(device);
}

export function stackOptions({
  headingFont,
  dark,
  colors,
  device,
}: {
  headingFont: string | undefined;
  dark: boolean;
  colors: NavigationColors;
  device: Device;
}): NativeStackNavigationOptions {
  const bar = device.platform === "ios" ? {} : { backgroundColor: colors.background };
  return {
    headerLargeTitleEnabled: true,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    headerStyle: bar,
    headerLargeStyle: bar,
    headerTintColor: colors.foreground,
    headerTitleStyle: { fontFamily: headingFont, color: colors.foreground },
    headerLargeTitleStyle: { fontFamily: headingFont, color: colors.foreground },
    contentStyle: { backgroundColor: colors.background },
    statusBarStyle: dark ? "light" : "dark",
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

export function pixels(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return undefined;
  const amount = Number.parseFloat(value);
  if (Number.isNaN(amount)) return undefined;
  return value.endsWith("rem") ? amount * 16 : amount;
}

export function sheetOptions({
  title,
  surface,
  close,
  device,
  height = "full",
  cornerRadius,
}: {
  title: string;
  surface: string | undefined;
  close: NativeStackNavigationOptions["headerLeft"];
  device: Device;
  height?: SheetHeight;
  cornerRadius?: number;
}): NativeStackNavigationOptions {
  if (height === "content") {
    return {
      title,
      presentation: "formSheet",
      sheetAllowedDetents: "fitToContents",
      sheetCornerRadius: cornerRadius,
      sheetGrabberVisible: true,
      sheetResizeAnimationEnabled: false,
      headerShown: false,
      contentStyle: { backgroundColor: surface },
    };
  }
  if (device.tablet) {
    return {
      title,
      presentation: "formSheet",
      sheetAllowedDetents: [1],
      headerLargeTitleEnabled: false,
      headerLeft: close,
      headerStyle: { backgroundColor: surface },
      contentStyle: { backgroundColor: surface, bottom: 0 },
    };
  }
  return {
    title,
    presentation: "modal",
    headerLargeTitleEnabled: false,
    headerLeft: close,
    ...(device.platform === "ios" ? {} : { headerStyle: { backgroundColor: surface } }),
    contentStyle: { backgroundColor: surface },
  };
}

export function sheetStepOptions(
  sheet: NativeStackNavigationOptions,
  { tablet }: Device,
): NativeStackNavigationOptions {
  return { ...sheet, presentation: "card", ...(tablet ? { headerTransparent: true } : {}) };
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
