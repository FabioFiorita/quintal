import { setStringAsync } from "expo-clipboard";

export function copyToPhone(text: string): Promise<boolean> {
  return setStringAsync(text);
}
