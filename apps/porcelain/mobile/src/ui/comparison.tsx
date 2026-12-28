import { View } from "react-native";
import { ScopedVariables } from "uniwind";
import { Words } from "./words.tsx";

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
          <View className="flex-row justify-between">
            <Words size="small" face="strong" tone={current ? "text" : "quiet"}>
              {name}
            </Words>
            <Words size="small" face="strong" even>
              {`${value} ${unit}`}
            </Words>
          </View>
          <ScopedVariables variables={{ "--share": `${(amount(value) / largest) * 100}%` }}>
            <View
              className={`h-6 w-[var(--share)] rounded-r-md ${current ? "bg-foreground" : "bg-edge"}`}
            />
          </ScopedVariables>
        </View>
      ))}
    </View>
  );
}
