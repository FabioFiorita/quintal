import { Text } from "@quintal/ui/mobile";
import { View } from "react-native";
import { ScopedVariables } from "uniwind";

const amount = (value: string) => Number.parseFloat(value.replaceAll(/[^\d.]/g, "")) || 0;

export function Comparison({
  rows,
}: {
  rows: readonly {
    readonly name: string;
    readonly value: string;
    readonly unit: string;
    readonly current: boolean;
  }[];
}) {
  const largest = Math.max(1, ...rows.map(({ value }) => amount(value)));
  return (
    <View className="gap-4">
      {rows.map(({ name, value, unit, current }) => (
        <View key={name} className="gap-1.5">
          <View className="flex-row justify-between gap-3">
            <Text variant="label">{name}</Text>
            <View className="shrink">
              <Text variant="label">{`${value} ${unit}`}</Text>
            </View>
          </View>
          <ScopedVariables variables={{ "--share": `${(amount(value) / largest) * 100}%` }}>
            <View
              className={`h-6 w-[var(--share)] rounded-r-md ${current ? "bg-foreground" : "bg-input"}`}
            />
          </ScopedVariables>
        </View>
      ))}
    </View>
  );
}
