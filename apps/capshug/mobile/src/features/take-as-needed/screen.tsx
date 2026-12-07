import { useIsOffline, useNewId, useTakeAsNeeded } from "@capshug/client";
import { doseVerb, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Button, FormScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { amountField, readAmount } from "../medicines/amounts.ts";
import { howMuchLabel } from "../medicines/wording.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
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
  const router = useRouter();
  const newId = useNewId();
  const offline = useIsOffline();
  const take = useTakeAsNeeded();
  const [doseId] = useState(newId);
  const [amount, setAmount] = useState(medicine.unit === "count" ? amountField(1, locale) : "");
  const [invalid, setInvalid] = useState(false);
  const context = doseVerb(medicine.form);

  function save() {
    const taken = readAmount(amount);
    setInvalid(taken === null || taken <= 0);
    if (taken === null || taken <= 0) return;
    take.mutate(
      {
        medicineId: medicine.id,
        dose: { id: doseId, amount: taken, takenAt: new Date().toISOString() },
      },
      { onSuccess: () => router.back() },
    );
    if (offline) router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: t("takeAsNeeded.title", { context }) }} />
      <Text variant="name">{medicine.name}</Text>
      <TextField
        label={howMuchLabel(
          t,
          medicine.unit,
          { many: "takeAsNeeded.howMany", much: "takeAsNeeded.howMuch" },
          context,
        )}
        value={amount}
        onChange={(value) => {
          setAmount(value);
          setInvalid(false);
        }}
        keyboard="decimal"
        error={invalid ? t("takeAsNeeded.invalid", { context }) : undefined}
      />
      {take.isError ? <Text variant="error">{problemMessage(t, take.error)}</Text> : null}
      <Button label={t("today.take", { context })} disabled={take.isPending} onPress={save} />
    </FormScreen>
  );
}
