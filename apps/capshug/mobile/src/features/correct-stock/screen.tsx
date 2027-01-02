import {
  refusedWith,
  useEditConflict,
  useNewId,
  useRecordStock,
  type EditConflict,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  MainAction,
  Text,
  NumberField,
  useLanguage,
  useSaveForm,
} from "../../ui/index.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { readStock } from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";
import { howMuchLabel } from "../medicines/wording.ts";

export function CorrectStockScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict((error) => refusedWith(error, "medicine_changed"));
  return (
    <WithMedicine waitForRefresh medicineId={medicineId} title={t("correctStock.title")}>
      {(medicine) => (
        <CorrectStockForm
          key={conflict.formKey(medicine.version)}
          medicine={medicine}
          conflict={conflict}
        />
      )}
    </WithMedicine>
  );
}

function CorrectStockForm({ medicine, conflict }: { medicine: Medicine; conflict: EditConflict }) {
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
  const form = useSaveForm({ conflict, problemText: (error) => problemMessage(t, error) });
  const amount = readStock(count, locale);

  function save() {
    if (amount === null) return form.invalid();
    form.save(
      recordStock,
      {
        medicineId: medicine.id,
        movement: { id: correctionId, kind: "adjust", count: amount, expectedStock },
      },
      () => {
        haptics.tap("success");
        router.back();
      },
    );
  }

  return (
    <ActionScreen failedSaves={form.failedSaves}>
      {conflict.changedElsewhere ? <Text variant="error">{t("medicines.changed")}</Text> : null}
      <Text variant="name">{medicine.name}</Text>
      <NumberField
        label={howMuchLabel(t, medicine.unit, {
          many: "correctStock.howMany",
          much: "correctStock.howMuch",
        })}
        value={count}
        onChange={setCount}
        error={form.failedSaves > 0 && amount === null ? t("correctStock.invalid") : undefined}
      />
      <MainAction
        label={t("correctStock.save")}
        loading={recordStock.isPending}
        problem={form.problem}
        onPress={save}
      />
    </ActionScreen>
  );
}
