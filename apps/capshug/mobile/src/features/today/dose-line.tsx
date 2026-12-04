import type { ReactNode } from "react";
import { View } from "react-native";
import { ColorDot, Text } from "../../ui/index.ts";
import type { DoseRow } from "./actions.ts";

export function DoseLine({
  row,
  detail,
  children,
}: {
  row: DoseRow;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <View className="min-h-14 flex-row items-center gap-3 py-1.5">
      <ColorDot color={row.medicine.color} />
      <View className="flex-1 gap-0.5">
        <Text variant="label" lines={2}>
          {row.medicine.name}
        </Text>
        {detail ? <Text variant="quiet">{detail}</Text> : null}
      </View>
      {children ? <View className="flex-row gap-2">{children}</View> : null}
    </View>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="gap-1 rounded-2xl border border-border bg-card px-4 py-3">
      {title ? <Text variant="heading">{title}</Text> : null}
      {children}
    </View>
  );
}
