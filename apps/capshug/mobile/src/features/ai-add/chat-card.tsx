import type { Medicine } from "@capshug/contracts";
import { Fragment } from "react";
import { View } from "react-native";
import {
  Button,
  Facts,
  Icon,
  IconButton,
  MedicineMark,
  Text,
  useClock,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { ForWhom } from "../people/person-choice.tsx";
import { factsOf, shortFacts } from "./chat-wording.ts";
import type { ChatMedicine } from "./chat.ts";
import { reviewedInput } from "./drafts.ts";

const card = "rounded-3xl border border-border bg-card";

function useFacts() {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const today = useToday();
  return (medicine: ChatMedicine) => {
    const checked = reviewedInput(medicine, today);
    return checked.ok ? factsOf(t, locale, clock.writeTime, medicine.draft, checked.input) : [];
  };
}

function OneMedicine({ medicine, onEdit }: { medicine: ChatMedicine; onEdit: () => void }) {
  const { t } = useLanguage();
  const { name, form, color } = medicine.draft;
  const facts = useFacts()(medicine);
  return (
    <View className={`${card} gap-3 p-4`}>
      <View className="flex-row items-center gap-3">
        <MedicineMark form={form} color={color} />
        <View className="flex-1">
          <Text variant="name">{name}</Text>
        </View>
      </View>
      {facts.map(({ label, value }) => (
        <Fragment key={label}>
          <View className="h-px bg-border" />
          <View accessible className="flex-row justify-between gap-4">
            <Text variant="quiet">{label}</Text>
            <View className="shrink items-end">
              {value.split("\n").map((line) => (
                <Text key={line} variant="label">
                  {line}
                </Text>
              ))}
            </View>
          </View>
        </Fragment>
      ))}
      <Button
        kind="secondary"
        label={t("medicines.edit")}
        accessibilityLabel={t("aiAdd.edit", { name })}
        onPress={onEdit}
      />
    </View>
  );
}

function SeveralMedicines({
  medicine,
  onEdit,
  onRemove,
}: {
  medicine: ChatMedicine;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const { name, form, color } = medicine.draft;
  return (
    <View className={`${card} gap-3 p-4`}>
      <View className="flex-row gap-3">
        <MedicineMark form={form} color={color} />
        <View className="flex-1">
          <Text variant="name">{name}</Text>
          <Facts facts={shortFacts(t, useFacts()(medicine))} />
        </View>
        <IconButton icon="close" label={t("aiAdd.remove", { name })} onPress={onRemove} />
      </View>
      <Button
        kind="secondary"
        size="compact"
        label={t("medicines.edit")}
        accessibilityLabel={t("aiAdd.edit", { name })}
        onPress={onEdit}
      />
    </View>
  );
}

export function MedicineCards({
  medicines,
  locked,
  onEdit,
  onRemove,
}: {
  medicines: readonly ChatMedicine[];
  locked: boolean;
  onEdit: (medicine: ChatMedicine) => void;
  onRemove: (key: string) => void;
}) {
  return (
    <View className="gap-2.5" pointerEvents={locked ? "none" : "auto"}>
      {medicines.length > 0 ? <ForWhom /> : null}
      {medicines.map((medicine) =>
        medicines.length === 1 ? (
          <OneMedicine key={medicine.key} medicine={medicine} onEdit={() => onEdit(medicine)} />
        ) : (
          <SeveralMedicines
            key={medicine.key}
            medicine={medicine}
            onEdit={() => onEdit(medicine)}
            onRemove={() => onRemove(medicine.key)}
          />
        ),
      )}
    </View>
  );
}

export function AddedCard({ medicine }: { medicine: Medicine }) {
  const { t } = useLanguage();
  const { name, strength, form, color } = medicine;
  return (
    <View accessible className={`${card} flex-row items-center gap-3 p-4`}>
      <MedicineMark form={form} color={color} />
      <View className="flex-1">
        <Text variant="name">{name}</Text>
        {strength ? <Text variant="quiet">{strength}</Text> : null}
      </View>
      <Icon name="check" size={18} tone="brand" bold />
      <Text variant="label">{t("medicineChat.added")}</Text>
    </View>
  );
}
