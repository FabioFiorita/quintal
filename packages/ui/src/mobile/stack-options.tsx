import {
  DarkTheme,
  DefaultTheme,
  type NativeStackNavigationOptions,
  type Theme,
} from "expo-router";
import { createContext, use, type ReactElement } from "react";
import { Platform, View } from "react-native";
import { ScopedVariables, useCSSVariable, useUniwind } from "uniwind";
import { useGoBack } from "./first-screen-under.tsx";
import { IconButton } from "./icon-button.tsx";
import {
  liquidGlassHeader,
  navigationTheme,
  pixels,
  sheetOptions,
  sheetSurface,
  sheetVariables,
  stackOptions,
  type Device,
  type NavigationColors,
  type SheetHeight,
} from "./navigation.ts";
import { SheetCloseButton, SheetTitle } from "./sheet-title.tsx";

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
  if (liquidGlassHeader(currentDevice())) {
    return <IconButton icon="close" label={label} onPress={close} />;
  }
  return <SheetCloseButton label={label} onPress={close} />;
}

function SheetSurface({ sheet, children }: { sheet: boolean; children: ReactElement }) {
  const surface = sheetSurface(useNavigationColors());
  if (!sheet) return children;
  return <ScopedVariables variables={sheetVariables(surface)}>{children}</ScopedVariables>;
}

const ContentHeightSheet = createContext(false);

export function useContentHeightSheet() {
  return use(ContentHeightSheet);
}

function ContentHeightSheetFrame({
  title,
  closeLabel,
  children,
}: {
  title: string;
  closeLabel: string;
  children: ReactElement;
}) {
  const close = useGoBack();
  return (
    <View className="rounded-t-4xl border-x border-t border-border bg-background">
      {Platform.OS === "ios" ? null : (
        <View aria-hidden className="items-center pt-2">
          <View className="h-1 w-9 rounded-full bg-muted-foreground/40" />
        </View>
      )}
      <View className="px-4 pt-3">
        <SheetTitle title={title} closeLabel={closeLabel} onClose={close} />
      </View>
      <View className="min-h-48">
        <ContentHeightSheet value>{children}</ContentHeightSheet>
      </View>
    </View>
  );
}

function sheetLayout({
  options,
  children,
  closeLabel,
}: {
  options: NativeStackNavigationOptions;
  children: ReactElement;
  closeLabel: string;
}) {
  if (options.presentation === "formSheet") {
    return (
      <SheetSurface sheet>
        <ContentHeightSheetFrame title={options.title ?? ""} closeLabel={closeLabel}>
          {children}
        </ContentHeightSheetFrame>
      </SheetSurface>
    );
  }
  return <SheetSurface sheet={options.presentation === "modal"}>{children}</SheetSurface>;
}

export function useSheets({ closeLabel }: { closeLabel: string }) {
  const surface = sheetSurface(useNavigationColors());
  const cornerRadius = pixels(useCSSVariable("--radius-4xl"));
  return {
    screenLayout: ({
      options,
      children,
    }: {
      options: NativeStackNavigationOptions;
      children: ReactElement;
    }) => sheetLayout({ options, children, closeLabel }),
    sheet: (title: string, { height }: { height?: SheetHeight } = {}) =>
      sheetOptions({
        title,
        surface,
        close: () => <CloseSheet label={closeLabel} />,
        device: currentDevice(),
        height,
        cornerRadius,
      }),
  };
}
