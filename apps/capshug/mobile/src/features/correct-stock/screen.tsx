import { useNewId, useRecordStock } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, MainAction, Text, NumberField, useLanguage } from "../../ui/index.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { readStock } from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { changeAlert } from "../medicines/change-alert.ts";
import { problemMessage } from "../medicines/problems.ts";
import { howMuchLabel } from "../medicines/wording.ts";

export function CorrectStockScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine waitForRefresh medicineId={medicineId} title={t("correctStock.title")}>
      {(medicine) => <CorrectStockForm medicine={medicine} />}
    </WithMedicine>
  );
}

function CorrectStockForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const newId = useNewId();
  const recordStock = useRecordStock();
  const [expectedStock] = useState(medicine.stock);
  const [correctionId] = useState(newId);
  const [count, setCount] = useState(
    medicine.stock === null ? "" : writeNumber(Math.max(medicine.stock, 0), locale),
  );
  const [submitted, setSubmitted] = useState(false);
  const amount = readStock(count, locale);

  function save() {
    setSubmitted(true);
    if (amount === null) return;
    haptics.tap("success");
    void recordStock
      .mutateAsync({
        medicineId: medicine.id,
        movement: { id: correctionId, kind: "adjust", count: amount, expectedStock },
      })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  return (
    <ActionScreen>
      <Text variant="name">{medicine.name}</Text>
      <NumberField
        label={howMuchLabel(t, medicine.unit, {
          many: "correctStock.howMany",
          much: "correctStock.howMuch",
        })}
        value={count}
        onChange={setCount}
        error={submitted && amount === null ? t("correctStock.invalid") : undefined}
      />
      <MainAction label={t("correctStock.save")} onPress={save} />
    </ActionScreen>
  );
}
