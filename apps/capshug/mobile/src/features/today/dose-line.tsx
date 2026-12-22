import type { Medicine } from "@capshug/contracts";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { PersonTag } from "../people/person-badge.tsx";
import {
  DetailLines,
  detailList,
  DoseName,
  LateTime,
  MedicineMark,
  Text,
  useLanguage,
  type Details,
} from "../../ui/index.ts";

export function DoseLine({
  medicine,
  facts,
  late,
  status,
  tag,
  owner = tag,
  onOpen,
  children,
}: {
  medicine: Medicine;
  facts: Details;
  late?: { label: string; time: string };
  status?: string;
  tag?: string;
  owner?: string;
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const onNameLine = !facts.text && !late;
  const trailing = onNameLine ? (facts.value ?? status) : status;
  const tagged = tag ? (
    <View className="flex-row flex-wrap items-center gap-x-2">
      <PersonTag label={tag} />
      {facts.text ? <Text variant="quiet">{facts.text}</Text> : null}
    </View>
  ) : undefined;
  const about = (
    <>
      <MedicineMark form={medicine.form} color={medicine.color} />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row flex-wrap items-start gap-x-2">
          <View className="max-w-full grow">
            <DoseName name={medicine.name} strength={medicine.strength} />
          </View>
          {trailing ? <Text variant="quiet">{trailing}</Text> : null}
        </View>
        <DetailLines
          details={onNameLine ? { ...facts, value: null } : facts}
          lead={late ? <LateTime label={late.label} time={late.time} /> : tagged}
        />
      </View>
    </>
  );
  return (
    <View className="min-h-16 flex-row flex-wrap items-center justify-end gap-x-3 gap-y-1 py-2">
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            t("today.openMedicine", { name: medicine.name }),
            medicine.strength,
            owner,
            late?.label,
            ...detailList(facts),
          ]
            .filter(Boolean)
            .join(", ")}
          onPress={onOpen}
          className="max-w-full grow basis-[fontScale(160)] flex-row items-center gap-3 self-stretch active:opacity-70"
        >
          {about}
        </Pressable>
      ) : (
        <View className="max-w-full grow basis-[fontScale(160)] flex-row items-center gap-3">
          {about}
        </View>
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
