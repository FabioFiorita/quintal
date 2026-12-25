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
  atWallClock,
  Button,
  DateField,
  ErrorState,
  ActionScreen,
  NotLoaded,
  OfflineNote,
  Text,
  NumberField,
  useFreshAnswer,
  useLanguage,
  useNow,
  useSaveForm,
  useToday,
  useAskFirst,
} from "../../ui/index.ts";
import { localDate } from "../../ui/dates.ts";
import { readNumber, writeNumber } from "../../ui/numbers.ts";
import { loadProblem, problemMessage } from "../history/problems.ts";
import { priceField, readPriceCents, shownStock } from "../medicines/amounts.ts";
import { howMuchLabel, quantityText } from "../medicines/wording.ts";
import { deviceCurrency, priceCurrency } from "../refill/currency.ts";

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

interface Problems {
  quantity?: string;
  date?: string;
  price?: string;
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
  const today = useToday();
  const now = useNow();
  const offline = useIsOffline();
  const edit = useEditRefill();
  const remove = useDeleteRefill();
  const [refill] = useState(initialRefill);
  const [boughtBefore] = useState(() =>
    localDate(Date.parse(refill.occurredAt), timeZone ?? undefined),
  );
  const [draft, setDraft] = useState(() => ({
    quantity: writeNumber(refill.quantity, locale),
    boughtOn: boughtBefore,
    price: refill.priceCents === null ? "" : priceField(refill.priceCents, locale),
  }));
  const form = useSaveForm({ conflict, problemText: (error) => problemMessage(t, error) });
  const currency = refill.currency ?? medicine.lastPrice?.currency ?? deviceCurrency();

  const { boughtOn, price } = draft;
  const amount = readNumber(draft.quantity, locale);
  const cents = price.trim() === "" ? undefined : readPriceCents(price, locale);
  const futureDate = boughtOn > today;
  const problems: Problems =
    form.failedSaves > 0
      ? {
          quantity: amount === null || amount <= 0 ? t("refill.invalidQuantity") : undefined,
          date: futureDate ? t("refill.invalidDate") : undefined,
          price:
            cents === null
              ? t("refill.invalidPrice", { example: priceField(2490, locale) })
              : undefined,
        }
      : {};

  function save() {
    if (amount === null || amount <= 0 || cents === null || futureDate) return form.invalid();
    const changes: EditRefill = {
      ...(amount === refill.quantity
        ? {}
        : { quantity: amount, expectedQuantity: refill.quantity }),
      ...(boughtOn === boughtBefore
        ? {}
        : { occurredAt: boughtOn === today ? now : atWallClock(boughtOn, "12:00") }),
      ...priceChange(refill, cents, currency),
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
      <Text variant="name">{medicine.name}</Text>
      <NumberField
        label={howMuchLabel(t, medicine.unit, { many: "refill.howMany", much: "refill.howMuch" })}
        value={draft.quantity}
        onChange={(quantity) => setDraft({ ...draft, quantity })}
        error={problems.quantity}
      />
      <DateField
        label={t("refill.boughtOn")}
        value={boughtOn}
        onChange={(day) => setDraft({ ...draft, boughtOn: day })}
        error={problems.date}
      />
      {currency === null ? null : (
        <NumberField
          label={t("refill.price", { currency: priceCurrency(currency, locale) })}
          value={price}
          onChange={(typed) => setDraft({ ...draft, price: typed })}
          error={problems.price}
        />
      )}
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
