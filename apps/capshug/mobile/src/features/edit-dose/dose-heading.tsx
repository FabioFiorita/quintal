import type { Dose, Medicine } from "@capshug/contracts";
import { View } from "react-native";
import { detailList, Facts, Text, useClock, useLanguage } from "../../ui/index.ts";
import { writeDay } from "../../ui/dates.ts";
import { useOtherPerson } from "../people/people.ts";
import { doseFacts, dueTime } from "../today/wording.ts";

export function DoseHeading({ dose, medicine }: { dose: Dose; medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const other = useOtherPerson(medicine.personId);
  const due =
    dose.source === "schedule"
      ? t("editDose.dueOn", {
          day: writeDay(dose.localDue.slice(0, 10), locale),
          time: dueTime(clock, dose),
        })
      : null;
  return (
    <View className="gap-0.5">
      <Text variant="name">{medicine.name}</Text>
      <Facts
        facts={[
          medicine.strength,
          other ? t("people.for", { name: other.label }) : null,
          ...detailList(doseFacts(t, locale, dose, medicine, due)),
        ].filter((fact): fact is string => Boolean(fact))}
      />
    </View>
  );
}
