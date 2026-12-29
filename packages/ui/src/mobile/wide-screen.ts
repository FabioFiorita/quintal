import { useWindowDimensions } from "react-native";

const wideScreen = { minWidth: 700, minHeight: 500 } as const;
const roomyWidth = 1000;

export const readableWidth = "w-full max-w-2xl self-center";

function isWideScreen({ width, height }: { width: number; height: number }) {
  return width >= wideScreen.minWidth && height >= wideScreen.minHeight;
}

export function useWideScreen() {
  return isWideScreen(useWindowDimensions());
}

export function useRoomyScreen(from: number = roomyWidth) {
  const window = useWindowDimensions();
  return isWideScreen(window) && window.width >= from;
}

export function useWindowSize() {
  return useWindowDimensions();
}
