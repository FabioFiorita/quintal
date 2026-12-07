import { useWindowDimensions } from "react-native";

export const wideScreen = { minWidth: 700, minHeight: 500 } as const;

export const readableWidth = "w-full max-w-2xl self-center";

export function isWideScreen({ width, height }: { width: number; height: number }) {
  return width >= wideScreen.minWidth && height >= wideScreen.minHeight;
}

export function useWideScreen() {
  return isWideScreen(useWindowDimensions());
}
