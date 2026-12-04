import { useNewId, useRecordStock } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, FormScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { amountField, readAmount } from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/medicine-form.tsx";
import { problemMessage } from "../medicines/problems.ts";
import { howMuchLabel } from "../medicines/wording.ts";

export function CorrectStockScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine medicineId={medicineId} title={t("correctStock.title")}>
      {(medicine) => <CorrectStockForm medicine={medicine} />}
    </WithMedicine>
  );
}

function CorrectStockForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const recordStock = useRecordStock();
  const [correctionId] = useState(newId);
  const [count, setCount] = useState(
    medicine.stock === null ? "" : amountField(Math.max(medicine.stock, 0), locale),
  );
  const [problem, setProblem] = useState<string>();
  const [savingProblem, setSavingProblem] = useState<string>();

  function save() {
    const amount = readAmount(count);
    setProblem(amount === null ? t("correctStock.invalid") : undefined);
    setSavingProblem(undefined);
    if (amount === null) return;
    recordStock.mutate(
      { medicineId: medicine.id, movement: { id: correctionId, kind: "adjust", count: amount } },
      {
        onSuccess: () => router.back(),
        onError: (error) => setSavingProblem(problemMessage(t, error)),
      },
    );
  }

  return (
    <FormScreen>
      <Text variant="heading">{medicine.name}</Text>
      <TextField
        label={howMuchLabel(t, medicine.unit, {
          many: "correctStock.howMany",
          much: "correctStock.howMuch",
        })}
        value={count}
        onChange={setCount}
        keyboard="decimal"
        error={problem}
        autoFocus
      />
      {savingProblem ? <Text variant="error">{savingProblem}</Text> : null}
      <Button label={t("correctStock.save")} disabled={recordStock.isPending} onPress={save} />
    </FormScreen>
  );
}
