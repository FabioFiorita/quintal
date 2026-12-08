import { Enter, Icon, Text } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { View } from "react-native";

export interface ReviewRow {
  key: string;
  label: string;
  mark?: ReactNode;
}

export function ReviewList({ rows, delay = 300 }: { rows: readonly ReviewRow[]; delay?: number }) {
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      {rows.map((row, order) => (
        <Enter key={row.key} delay={delay + order * 140} from="start">
          <View
            className={`min-h-13 flex-row items-center gap-3 px-4 py-3 ${order > 0 ? "border-t border-border" : ""}`}
          >
            {row.mark ?? <Icon name="check" size={16} bold tone="brand" />}
            <View className="min-w-0 flex-1">
              <Text variant="label">{row.label}</Text>
            </View>
          </View>
        </Enter>
      ))}
    </View>
  );
}
