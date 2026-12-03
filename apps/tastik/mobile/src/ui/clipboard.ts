import { setStringAsync } from "expo-clipboard";

export function copyText(text: string): Promise<boolean> {
  return setStringAsync(text);
}
