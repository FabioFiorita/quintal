import { Exit } from "@quintal/ui/mobile";
import { View } from "react-native";

const fills = {
  red: "bg-medicine-red",
  orange: "bg-medicine-orange",
  amber: "bg-medicine-amber",
  green: "bg-medicine-green",
  teal: "bg-medicine-teal",
  sky: "bg-medicine-sky",
  blue: "bg-medicine-blue",
  violet: "bg-medicine-violet",
  pink: "bg-medicine-pink",
  stone: "bg-medicine-stone",
} as const;

export type PackColor = keyof typeof fills;

export function Bubbles({
  full,
  popped,
  color,
  label,
  quiet = false,
  pops = false,
}: {
  full: number;
  popped: number;
  color: PackColor;
  label: string;
  quiet?: boolean;
  pops?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      className={`max-w-68 flex-row flex-wrap gap-1.5 self-start rounded-xl border border-foil-edge bg-foil p-2 ${quiet ? "opacity-50" : ""}`}
    >
      {Array.from({ length: full }, (_, index) => {
        const bubble = (
          <View
            className={`size-5 rounded-full border border-b-2 border-shade/25 p-[3px] ${fills[color]}`}
          >
            <View className="size-1.5 rounded-full bg-gloss/70" />
          </View>
        );
        return pops ? (
          <Exit key={`full-${index}`} pop>
            {bubble}
          </Exit>
        ) : (
          <View key={`full-${index}`}>{bubble}</View>
        );
      })}
      {Array.from({ length: popped }, (_, index) => (
        <View
          key={`popped-${index}`}
          className="size-5 rounded-full border border-t-2 border-shade/20 bg-cavity"
        >
          <View className="absolute -right-1 -top-1 h-2 w-3 rotate-45 rounded-sm border border-foil-edge bg-foil" />
        </View>
      ))}
    </View>
  );
}

export function Level({
  fraction,
  color,
  label,
  quiet = false,
}: {
  fraction: number;
  color: PackColor;
  label: string;
  quiet?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      className={`h-3 overflow-hidden rounded-full bg-muted ${quiet ? "opacity-50" : ""}`}
    >
      <View
        className={`h-full rounded-full ${fills[color]}`}
        style={{ width: `${Math.round(Math.min(Math.max(fraction, 0), 1) * 100)}%` }}
      />
    </View>
  );
}

export function ColorDot({ color }: { color: PackColor }) {
  return <View className={`size-7 rounded-full ${fills[color]}`} />;
}
