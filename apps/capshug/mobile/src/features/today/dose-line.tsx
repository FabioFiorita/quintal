import type { ReactNode } from "react";
import { View } from "react-native";
import { LateTag, MedicineMark, Text } from "../../ui/index.ts";
import type { DoseRow } from "./actions.ts";

export function DoseLine({
  row,
  detail,
  late,
  children,
}: {
  row: DoseRow;
  detail: string;
  late?: string;
  children?: ReactNode;
}) {
  return (
    <View className="min-h-16 flex-row items-center gap-3 py-2">
      <MedicineMark form={row.medicine.form} color={row.medicine.color} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="label" lines={2}>
          {row.medicine.name}
        </Text>
        {late || detail ? (
          <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1">
            {late ? <LateTag label={late} /> : null}
            {detail ? <Text variant="quiet">{detail}</Text> : null}
          </View>
        ) : null}
      </View>
      {children ? <View className="flex-row items-center gap-1">{children}</View> : null}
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
