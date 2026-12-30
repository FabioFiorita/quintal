import { Text } from "react-native";

const tones = {
  celadon: "font-sans text-celadon-ink",
  amber: "font-sans text-amber-ink",
  added: "font-mono text-added",
  removed: "font-mono text-removed",
  merged: "font-mono text-merged",
} as const;

export type StatusTone = keyof typeof tones;

export function StatusText({
  tone,
  lines,
  children,
}: {
  tone: StatusTone;
  lines?: number;
  children: string;
}) {
  return (
    <Text
      numberOfLines={lines}
      className={`text-[15px] leading-[21px] font-semibold ${tones[tone]}`}
    >
      {children}
    </Text>
  );
}
