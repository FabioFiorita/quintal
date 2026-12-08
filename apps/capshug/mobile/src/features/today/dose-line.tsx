import type { Medicine } from "@capshug/contracts";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { LateTime, MedicineMark, Text, useLanguage } from "../../ui/index.ts";

export function DoseLine({
  medicine,
  detail,
  late,
  status,
  onOpen,
  children,
}: {
  medicine: Medicine;
  detail: string;
  late?: { label: string; time: string };
  status?: string;
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const about = (
    <>
      <MedicineMark form={medicine.form} color={medicine.color} />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-start gap-2">
          <View className="min-w-0 flex-1">
            <Text variant="label" lines={2}>
              {medicine.name}
            </Text>
          </View>
          {status ? <Text variant="quiet">{status}</Text> : null}
        </View>
        {late ? (
          <LateTime label={late.label} time={late.time} detail={detail} />
        ) : detail ? (
          <Text variant="quiet">{detail}</Text>
        ) : null}
      </View>
    </>
  );
  return (
    <View className="min-h-16 flex-row items-center gap-3 py-2">
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            t("today.openMedicine", { name: medicine.name }),
            late?.label,
            detail,
          ]
            .filter(Boolean)
            .join(", ")}
          onPress={onOpen}
          className="min-w-0 flex-1 flex-row items-center gap-3 self-stretch active:opacity-70"
        >
          {about}
        </Pressable>
      ) : (
        <View className="min-w-0 flex-1 flex-row items-center gap-3">{about}</View>
      )}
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
