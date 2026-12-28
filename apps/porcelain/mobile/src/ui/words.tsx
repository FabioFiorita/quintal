import type { ReactNode } from "react";
import { Text } from "react-native";

const sizes = {
  tiny: "text-[12px] leading-[17px]",
  small: "text-[14px] leading-[20px]",
  regular: "text-[16px] leading-[23px]",
  large: "text-[19px] leading-[25px]",
  huge: "text-[30px] leading-[36px]",
} as const;

const tones = {
  text: "text-foreground",
  quiet: "text-muted-foreground",
  celadon: "text-celadon-ink",
  amber: "text-amber-ink",
  added: "text-added",
  removed: "text-removed",
  paper: "text-paper",
} as const;

const faces = {
  plain: "font-sans font-normal",
  strong: "font-sans font-semibold",
  heading: "font-heading font-semibold",
  mono: "font-mono",
} as const;

export type WordsTone = keyof typeof tones;

export function Words({
  size = "regular",
  tone = "text",
  face = "plain",
  lines,
  cut = "tail",
  center = false,
  even = false,
  selectable = false,
  heading = false,
  live = false,
  children,
}: {
  size?: keyof typeof sizes;
  tone?: WordsTone;
  face?: keyof typeof faces;
  lines?: number;
  cut?: "head" | "middle" | "tail";
  center?: boolean;
  even?: boolean;
  selectable?: boolean;
  heading?: boolean;
  live?: boolean;
  children: ReactNode;
}) {
  return (
    <Text
      numberOfLines={lines}
      ellipsizeMode={cut}
      selectable={selectable}
      accessibilityRole={heading ? "header" : undefined}
      accessibilityLiveRegion={live ? "polite" : undefined}
      className={`${sizes[size]} ${tones[tone]} ${faces[face]} ${center ? "text-center" : ""} ${even ? "tabular-nums" : ""}`}
    >
      {children}
    </Text>
  );
}
