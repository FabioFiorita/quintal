import { useNewId, useTakeAsNeeded } from "@capshug/client";
import { doseVerb, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, MainAction, Text, TextField, useLanguage } from "../../ui/index.ts";
import { amountField, readAmount } from "../medicines/amounts.ts";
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
  const [amount, setAmount] = useState(medicine.unit === "count" ? amountField(1, locale) : "");
  const [invalid, setInvalid] = useState(false);
  const context = doseVerb(medicine.form);
  const person = useOtherPerson(medicine.personId)?.label;
  const unit = medicine.unit === "count" ? null : t(`unit.${medicine.unit}`);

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
    const taken = readAmount(amount);
    setInvalid(taken === null || taken <= 0);
    if (taken === null || taken <= 0) return;
    haptics.tap("success");
    void take
      .mutateAsync({
        medicineId: medicine.id,
        dose: { id: doseId, amount: taken, takenAt: new Date().toISOString() },
      })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  return (
    <ActionScreen>
      <Stack.Screen options={{ title: t("takeAsNeeded.title", { context }) }} />
      <Text variant="name">{medicine.name}</Text>
      <TextField
        label={question()}
        value={amount}
        onChange={(value) => {
          setAmount(value);
          setInvalid(false);
        }}
        keyboard="decimal"
        error={
          invalid
            ? t(person === undefined ? "takeAsNeeded.invalid" : "takeAsNeeded.invalidFor", {
                context,
              })
            : undefined
        }
      />
      <MainAction label={t("today.take", { context })} onPress={save} />
    </ActionScreen>
  );
}
