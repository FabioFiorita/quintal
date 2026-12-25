import {
  refusedWith,
  useEditConflict,
  type EditConflict,
  useDeleteRefill,
  useEditRefill,
  useHistory,
  useIsOffline,
  useMedicines,
} from "@capshug/client";
import type { EditRefill, Medicine, Refill } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  MainAction,
  Button,
  ErrorState,
  ActionScreen,
  NotLoaded,
  OfflineNote,
  Text,
  useFreshAnswer,
  useLanguage,
  useNow,
  useSaveForm,
  useAskFirst,
} from "../../ui/index.ts";
import { localDate } from "../../ui/dates.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { loadProblem, problemMessage } from "../history/problems.ts";
import { priceField, shownStock } from "../medicines/amounts.ts";
import { quantityText } from "../medicines/wording.ts";
import { deviceCurrency } from "../refill/currency.ts";
import { RefillFields, useRefillDraft } from "../refill/fields.tsx";

export function EditRefillScreen({ date, refillId }: { date: string; refillId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict((error) => refusedWith(error, "medicine_changed"));
  const router = useRouter();
  const history = useFreshAnswer(useHistory(date));
  const medicines = useMedicines();
  const [closing, setClosing] = useState(false);
  if (closing || !history.data || !medicines.data) {
    return (
      <NotLoaded
        loads={[history, medicines]}
        waiting={closing}
        label={t("editRefill.title")}
        notSaved={t("history.notSaved")}
        problem={(error) => loadProblem(t, error)}
      />
    );
  }
  const refill = history.data.refills.find(({ id }) => id === refillId);
  const medicine = medicines.data.find(({ id }) => id === refill?.medicineId);
  if (!refill || !medicine) {
    return (
      <ErrorState
        title={t("history.refillGone")}
        action={{ label: t("app.close"), onPress: () => router.back() }}
      />
    );
  }
  return (
    <EditRefillForm
      key={conflict.formKey(refill.quantity)}
      conflict={conflict}
      refill={refill}
      medicine={medicine}
      timeZone={history.data.timeZone}
      onDone={() => {
        setClosing(true);
        router.back();
      }}
    />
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
  const offline = useIsOffline();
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
      {offline ? <OfflineNote>{t("history.offline")}</OfflineNote> : null}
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
