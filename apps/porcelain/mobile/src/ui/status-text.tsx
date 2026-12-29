import { Text } from "react-native";

const tones = {
  celadon: "text-celadon-ink",
  amber: "text-amber-ink",
  added: "font-mono text-added",
  removed: "font-mono text-removed",
} as const;

export type StatusTone = keyof typeof tones;

export function StatusText({ tone, children }: { tone: StatusTone; children: string }) {
  return (
    <Text className={`text-[15px] leading-[21px] font-semibold ${tones[tone]}`}>{children}</Text>
  );
}
