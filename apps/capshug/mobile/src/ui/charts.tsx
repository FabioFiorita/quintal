import type { ReactNode } from "react";
import { Text } from "@quintal/ui/mobile";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useCSSVariable } from "uniwind";

const tones = {
  primary: { fill: "bg-selected", variable: "--color-selected" },
  "running-low": { fill: "bg-running-low", variable: "--color-running-low" },
  destructive: { fill: "bg-destructive", variable: "--color-destructive" },
  quiet: { fill: "bg-muted-foreground", variable: "--color-muted-foreground" },
} as const;

export type ChartTone = keyof typeof tones;

export interface ChartPart {
  readonly value: number;
  readonly tone: ChartTone;
}

const toneNames = Object.keys(tones) as ChartTone[];

function useToneColors() {
  const values = useCSSVariable([
    ...toneNames.map((tone) => tones[tone].variable),
    "--color-muted",
  ]).map((value) => (typeof value === "string" ? value : undefined));
  return {
    track: values.at(-1),
    of: (tone: ChartTone) => values[toneNames.indexOf(tone)],
  };
}

function totalOf(parts: readonly ChartPart[]) {
  return parts.reduce((sum, part) => sum + part.value, 0);
}

const donutSize = 152;
const donutStroke = 18;
const radius = (donutSize - donutStroke) / 2;
const circumference = 2 * Math.PI * radius;
const center = donutSize / 2;
const sliceGap = 3;

export function Donut({
  parts,
  label,
  children,
}: {
  parts: readonly ChartPart[];
  label: string;
  children: ReactNode;
}) {
  const colors = useToneColors();
  const total = totalOf(parts);
  const shown = parts.filter((part) => part.value > 0);
  const gap = shown.length > 1 ? sliceGap : 0;
  const arcs = shown.map((part, index) => {
    const start = (totalOf(shown.slice(0, index)) / total) * circumference;
    const length = Math.max((part.value / total) * circumference - gap, 1);
    return { ...part, start, length };
  });
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="size-38 items-center justify-center"
    >
      <View aria-hidden className="absolute inset-0">
        <Svg width={donutSize} height={donutSize} viewBox={`0 0 ${donutSize} ${donutSize}`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={colors.track}
            strokeWidth={donutStroke}
          />
          {arcs.map((arc) => (
            <Circle
              key={arc.tone}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={colors.of(arc.tone)}
              strokeWidth={donutStroke}
              strokeDasharray={`${arc.length} ${circumference - arc.length}`}
              strokeDashoffset={-arc.start}
              transform={`rotate(-90 ${center} ${center})`}
            />
          ))}
        </Svg>
      </View>
      <View aria-hidden className="items-center">
        {children}
      </View>
    </View>
  );
}

export function Swatch({ tone }: { tone: ChartTone }) {
  return <View className={`size-3 rounded-full ${tones[tone].fill}`} />;
}

export function StackedBar({
  parts,
  of,
  label,
}: {
  parts: readonly ChartPart[];
  of: number;
  label: string;
}) {
  const total = totalOf(parts);
  const width = of > 0 ? Math.max((total / of) * 100, total > 0 ? 2 : 0) : 0;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="h-3 overflow-hidden rounded-full bg-muted"
    >
      <View className="h-full flex-row gap-0.5" style={{ width: `${width}%` }}>
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <View
              key={part.tone}
              className={`h-full ${tones[part.tone].fill}`}
              style={{ flex: part.value }}
            />
          ))}
      </View>
    </View>
  );
}

export interface Column {
  readonly key: string;
  readonly label: string;
  readonly parts: readonly ChartPart[];
}

export function Columns({
  columns,
  firstLabel,
  lastLabel,
}: {
  columns: readonly Column[];
  firstLabel: string;
  lastLabel: string;
}) {
  const highest = Math.max(1, ...columns.map((column) => totalOf(column.parts)));
  return (
    <View className="gap-1.5">
      <View className="h-32 flex-row items-end gap-0.5">
        {columns.map((column) => {
          const total = totalOf(column.parts);
          return (
            <View
              key={column.key}
              accessible
              accessibilityRole="image"
              accessibilityLabel={column.label}
              className="h-full flex-1 justify-end"
            >
              {total === 0 ? (
                <View className="h-0.5 rounded-full bg-muted" />
              ) : (
                <View
                  className="w-full flex-col-reverse gap-px overflow-hidden rounded-t-md"
                  style={{ height: `${Math.max((total / highest) * 100, 3)}%` }}
                >
                  {column.parts
                    .filter((part) => part.value > 0)
                    .map((part) => (
                      <View
                        key={part.tone}
                        className={tones[part.tone].fill}
                        style={{ flex: part.value }}
                      />
                    ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
      <View aria-hidden className="flex-row justify-between gap-3">
        <Text variant="quiet">{firstLabel}</Text>
        <Text variant="quiet">{lastLabel}</Text>
      </View>
    </View>
  );
}
