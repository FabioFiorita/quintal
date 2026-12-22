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
  navigationTheme,
  pixels,
  sheetOptions,
  sheetStepOptions,
  sheetSurface,
  sheetVariables,
  stackOptions,
  type Device,
  type NavigationColors,
  type SheetHeight,
} from "./navigation.ts";
import { SheetTitle } from "./sheet-title.tsx";

export function currentDevice(): Device {
  return {
    platform: Platform.OS,
    version: Platform.Version,
    tablet: Platform.OS === "ios" && Platform.isPad,
  };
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

const InsideSheet = createContext(false);

export function useInsideSheet() {
  return use(InsideSheet);
}

function SheetSurface({ sheet, children }: { sheet: boolean; children: ReactElement }) {
  const surface = sheetSurface(useNavigationColors());
  if (!sheet) return children;
  return (
    <ScopedVariables variables={sheetVariables(surface)}>
      <InsideSheet value>{children}</InsideSheet>
    </ScopedVariables>
  );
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
      <View className="px-4 pt-4">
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
  if (options.sheetAllowedDetents === "fitToContents") {
    return (
      <SheetSurface sheet>
        <ContentHeightSheetFrame title={options.title ?? ""} closeLabel={closeLabel}>
          {children}
        </ContentHeightSheetFrame>
      </SheetSurface>
    );
  }
  return (
    <SheetSurface sheet={options.presentation === "modal" || options.presentation === "formSheet"}>
      {children}
    </SheetSurface>
  );
}

export function useSheets({ closeLabel }: { closeLabel: string }) {
  const surface = sheetSurface(useNavigationColors());
  const cornerRadius = pixels(useCSSVariable("--radius-4xl"));
  const sheet = (title: string, { height }: { height?: SheetHeight } = {}) =>
    sheetOptions({
      title,
      surface,
      close: () => <CloseSheet label={closeLabel} />,
      device: currentDevice(),
      height,
      cornerRadius,
    });
  return {
    screenLayout: ({
      options,
      children,
    }: {
      options: NativeStackNavigationOptions;
      children: ReactElement;
    }) => sheetLayout({ options, children, closeLabel }),
    sheet,
    firstSheetStep: (title: string) => sheetStepOptions(sheet(title), currentDevice()),
    sheetOnTablet: (title: string): NativeStackNavigationOptions =>
      currentDevice().tablet ? sheet(title) : { title, headerLargeTitleEnabled: false },
  };
}
