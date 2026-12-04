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
}: {
  full: number;
  popped: number;
  color: PackColor;
  label: string;
  quiet?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      className={`flex-row flex-wrap gap-1.5 ${quiet ? "opacity-50" : ""}`}
    >
      {Array.from({ length: full }, (_, index) => (
        <View key={`full-${index}`} className={`size-4 rounded-full ${fills[color]}`} />
      ))}
      {Array.from({ length: popped }, (_, index) => (
        <View
          key={`popped-${index}`}
          className="size-4 rounded-full border border-input bg-muted"
        />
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
