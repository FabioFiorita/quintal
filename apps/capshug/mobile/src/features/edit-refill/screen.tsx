import {
  refusedWith,
  useEditConflict,
  type EditConflict,
  useDeleteRefill,
  useEditRefill,
} from "@capshug/client";
import type { EditRefill, Medicine, Refill } from "@capshug/contracts";
import { useState } from "react";
import {
  MainAction,
  Button,
  ActionScreen,
  OfflineNote,
  Text,
  useLanguage,
  useNow,
  useSaveForm,
  useAskFirst,
} from "../../ui/index.ts";
import { localDate } from "../../ui/dates.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { problemMessage } from "../history/problems.ts";
import { WithRecord } from "../history/with-record.tsx";
import { priceField, shownStock } from "../medicines/amounts.ts";
import { quantityText } from "../medicines/wording.ts";
import { deviceCurrency } from "../refill/currency.ts";
import { RefillFields, useRefillDraft } from "../refill/fields.tsx";

export function EditRefillScreen({ date, refillId }: { date: string; refillId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict((error) => refusedWith(error, "medicine_changed"));
  return (
    <WithRecord
      date={date}
      find={({ refills }) => refills.find(({ id }) => id === refillId)}
      title={t("editRefill.title")}
      gone={t("history.refillGone")}
    >
      {({ record, medicine, timeZone, close }) => (
        <EditRefillForm
          key={conflict.formKey(record.quantity)}
          conflict={conflict}
          refill={record}
          medicine={medicine}
          timeZone={timeZone}
          onDone={close}
        />
      )}
    </WithRecord>
  );
}

function priceChange(refill: Refill, cents: number | undefined, currency: string | null) {
  if (cents === undefined) {
    return refill.priceCents === null ? {} : { priceCents: null, currency: null };
  }
  if (currency === null) return {};
  return cents === refill.priceCents && currency === refill.currency
    ? {}
    : { priceCents: cents, currency };
}

function EditRefillForm({
  refill: initialRefill,
  conflict,
  medicine,
  timeZone,
  onDone,
}: {
  conflict: EditConflict;
  refill: Refill;
  medicine: Medicine;
  timeZone: string | null;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const askFirst = useAskFirst();
  const now = useNow();
  const edit = useEditRefill();
  const remove = useDeleteRefill();
  const [refill] = useState(initialRefill);
  const [boughtBefore] = useState(() =>
    localDate(Date.parse(refill.occurredAt), timeZone ?? undefined),
  );
  const fields = useRefillDraft(() => ({
    quantity: writeNumber(refill.quantity, locale),
    boughtOn: boughtBefore,
    price: refill.priceCents === null ? "" : priceField(refill.priceCents, locale),
  }));
  const form = useSaveForm({ conflict, problemText: (error) => problemMessage(t, error) });
  const currency = refill.currency ?? medicine.lastPrice?.currency ?? deviceCurrency();

  const { typed } = fields;

  function save() {
    if (typed === null) return form.invalid();
    const { quantity, priceCents, occurredAt = now } = typed;
    const changes: EditRefill = {
      ...(quantity === refill.quantity ? {} : { quantity, expectedQuantity: refill.quantity }),
      ...(fields.draft.boughtOn === boughtBefore ? {} : { occurredAt }),
      ...priceChange(refill, priceCents, currency),
    };
    if (Object.keys(changes).length === 0) {
      onDone();
      return;
    }
    form.save(edit, { refillId: refill.id, changes }, onDone);
  }

  function confirmDelete() {
    askFirst(
      t("editRefill.deleteConfirm", { name: medicine.name }),
      [
        medicine.stock === null
          ? null
          : t("editRefill.deleteStock", {
              amount: quantityText(t, locale, shownStock(refill.quantity), medicine),
            }),
        t("history.cannotUndo"),
      ]
        .filter(Boolean)
        .join(" "),
      {
        label: t("medicines.delete"),
        danger: true,
        onPress: () => form.save(remove, refill.id, onDone),
      },
    );
  }

  return (
    <ActionScreen failedSaves={form.failedSaves}>
      {conflict.changedElsewhere ? <Text variant="error">{t("medicines.changed")}</Text> : null}
      <OfflineNote>{t("history.offline")}</OfflineNote>
      <RefillFields
        medicine={medicine}
        currency={currency}
        form={fields}
        checked={form.failedSaves > 0}
      />
      <MainAction
        label={t("editRefill.save")}
        disabled={remove.isPending}
        loading={edit.isPending}
        problem={form.problem}
        onPress={save}
      />
      <Button
        kind="danger"
        label={t("editRefill.delete")}
        disabled={edit.isPending}
        loading={remove.isPending}
        onPress={confirmDelete}
      />
    </ActionScreen>
  );
}
