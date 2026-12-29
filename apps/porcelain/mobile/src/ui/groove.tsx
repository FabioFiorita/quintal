import type { ClaimStatus } from "@porcelain/contracts/rules";
import { View } from "react-native";
import { ScopedVariables } from "uniwind";

const fills: Record<ClaimStatus, string> = {
  proven: "bg-celadon",
  doubt: "bg-amber",
  stale: "bg-amber/45",
  unchecked: "",
};

export function Groove({ marks, label }: { marks: readonly ClaimStatus[]; label: string }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="my-1.5 h-2 flex-row gap-px overflow-hidden rounded-[3px] bg-groove"
    >
      {marks.map((mark, index) => (
        <View key={index} className={`flex-1 ${fills[mark]}`} />
      ))}
    </View>
  );
}

export function Meter({ value, most, label }: { value: number; most: number; label: string }) {
  return (
    <ScopedVariables
      variables={{ "--filled": `${most === 0 ? 0 : Math.round((value / most) * 100)}%` }}
    >
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        className="h-2 overflow-hidden rounded-[3px] bg-groove"
      >
        <View className="h-full w-[var(--filled)] bg-celadon" />
      </View>
    </ScopedVariables>
  );
}
