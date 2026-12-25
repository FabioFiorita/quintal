import { useNewId, useTakeAsNeeded } from "@capshug/client";
import { doseVerb, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, MainAction, Text, NumberField, useLanguage } from "../../ui/index.ts";
import { readNumber, writeNumber } from "../../ui/numbers.ts";
import { invalidDose } from "../medicine-form/problems.ts";
import { readDose } from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { changeAlert } from "../medicines/change-alert.ts";
import { useOtherPerson } from "../people/people.ts";
import { problemMessage } from "../today/problems.ts";

export function TakeAsNeededScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine medicineId={medicineId} title={t("takeAsNeeded.title", { context: doseVerb() })}>
      {(medicine) => <TakeAsNeededForm medicine={medicine} />}
    </WithMedicine>
  );
}

function TakeAsNeededForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const newId = useNewId();
  const take = useTakeAsNeeded();
  const [doseId] = useState(newId);
  const [amount, setAmount] = useState(medicine.unit === "count" ? writeNumber(1, locale) : "");
  const [invalid, setInvalid] = useState(false);
  const context = doseVerb(medicine.form);
  const person = useOtherPerson(medicine.personId)?.label;
  const unit = medicine.unit === "count" ? null : t(`widget.unit.${medicine.unit}`);

  function question() {
    if (person === undefined) {
      return unit === null
        ? t("takeAsNeeded.howMany", { context })
        : t("takeAsNeeded.howMuch", { unit, context });
    }
    return unit === null
      ? t("takeAsNeeded.howManyFor", { person, context })
      : t("takeAsNeeded.howMuchFor", { person, unit, context });
  }

  function save() {
    const taken = readDose(amount, locale);
    setInvalid(taken === null);
    if (taken === null) return;
    haptics.tap("success");
    void take
      .mutateAsync({
        medicineId: medicine.id,
        dose: { id: doseId, amount: taken, takenAt: new Date().toISOString() },
      })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  function problem() {
    if (readNumber(amount, locale)) return invalidDose(t, locale);
    return t(person === undefined ? "takeAsNeeded.invalid" : "takeAsNeeded.invalidFor", {
      context,
    });
  }

  return (
    <ActionScreen>
      <Stack.Screen options={{ title: t("takeAsNeeded.title", { context }) }} />
      <Text variant="name">{medicine.name}</Text>
      <NumberField
        label={question()}
        value={amount}
        onChange={(value) => {
          setAmount(value);
          setInvalid(false);
        }}
        error={invalid ? problem() : undefined}
      />
      <MainAction label={t("today.take", { context })} onPress={save} />
    </ActionScreen>
  );
}
