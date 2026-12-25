import type { Dose, Medicine } from "@capshug/contracts";
import { View } from "react-native";
import { detailList, Facts, Text, useClock, useLanguage } from "../../ui/index.ts";
import { doseFacts, dueTime } from "./wording.ts";

export function DoseHeading({
  dose,
  medicine,
  person,
  due,
}: {
  dose: Dose;
  medicine: Medicine;
  person?: string | undefined;
  due: (time: string) => string | null;
}) {
  const { t, locale } = useLanguage();
  const when = due(dueTime(useClock(), dose));
  return (
    <View className="gap-0.5">
      <Text variant="name">{medicine.name}</Text>
      <Facts
        facts={[
          medicine.strength,
          person,
          ...detailList(doseFacts(t, locale, dose, medicine, when)),
        ].filter((fact): fact is string => Boolean(fact))}
      />
    </View>
  );
}
