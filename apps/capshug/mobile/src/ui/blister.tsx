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

function sizeOf(small: boolean) {
  return small ? "size-4" : "size-5";
}

function FullBubble({ color, pops, small }: { color: PackColor; pops: boolean; small: boolean }) {
  const bubble = (
    <View
      className={`${sizeOf(small)} rounded-full border border-b-2 border-shade/25 p-[3px] ${fills[color]}`}
    >
      <View className={`${small ? "size-1" : "size-1.5"} rounded-full bg-gloss/70`} />
    </View>
  );
  return pops ? <Exit pop>{bubble}</Exit> : bubble;
}

function PoppedBubble({ small }: { small: boolean }) {
  return (
    <View className={`${sizeOf(small)} rounded-full border border-t-2 border-shade/20 bg-cavity`}>
      <View className="absolute -right-1 -top-1 h-2 w-3 rotate-45 rounded-sm border border-foil-edge bg-foil" />
    </View>
  );
}

export function Bubbles({
  full,
  rows,
  color,
  label,
  quiet = false,
  pops = false,
  small = false,
}: {
  full: number;
  rows: readonly (readonly number[])[];
  color: PackColor;
  label: string;
  quiet?: boolean;
  pops?: boolean;
  small?: boolean;
}) {
  const gap = small ? "gap-1" : "gap-1.5";
  const width = rows[0]?.reduce((sum, count) => sum + count, 0) ?? 0;
  const bubble = (at: number) =>
    at < full ? (
      <FullBubble key={`full-${at}`} color={color} pops={pops} small={small} />
    ) : (
      <PoppedBubble key={`popped-${at - full}`} small={small} />
    );
  return (
    <View
      accessible
      accessibilityLabel={label}
      className={`${gap} self-start rounded-xl border border-foil-edge bg-foil p-2 ${quiet ? "opacity-50" : ""}`}
    >
      {rows.map((halves, row) => (
        <View key={row} className="flex-row gap-3">
          {halves.map((count, half) => (
            <View key={half} className={`flex-row ${gap}`}>
              {Array.from({ length: count }, (_, at) =>
                bubble(row * width + (half === 0 ? 0 : (halves[0] ?? 0)) + at),
              )}
            </View>
          ))}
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
