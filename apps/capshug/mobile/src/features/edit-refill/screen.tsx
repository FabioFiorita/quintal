import {
  CapshugApiError,
  useEditConflict,
  useDeleteRefill,
  useEditRefill,
  useHistory,
  useIsOffline,
  useMedicines,
} from "@capshug/client";
import type { EditRefill, Medicine, Refill } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import {
  MainAction,
  atWallClock,
  Button,
  DateField,
  ErrorState,
  ActionScreen,
  Loading,
  OfflineNote,
  Text,
  TextField,
  useLanguage,
  useNow,
  useToday,
} from "../../ui/index.ts";
import { localDate } from "../../ui/dates.ts";
import { loadProblem, problemMessage } from "../history/problems.ts";
import { amountField, priceField, readAmount, readPriceCents } from "../medicines/amounts.ts";
import { howMuchLabel, quantityText } from "../medicines/wording.ts";
import { deviceCurrency, priceCurrency } from "../refill/currency.ts";

export function EditRefillScreen({ date, refillId }: { date: string; refillId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict();
  const router = useRouter();
  const history = useHistory(date);
  const medicines = useMedicines();
  const [closing, setClosing] = useState(false);
  const [opened, setOpened] = useState(false);
  if (!opened && history.isSuccess && !history.isFetching) setOpened(true);
  if (closing || (!opened && history.isFetching) || history.isPending || medicines.isPending) {
    return <Loading label={t("editRefill.title")} />;
  }
  if ((!opened && history.isError) || !history.data || !medicines.data) {
    return (
      <ErrorState
        title={loadProblem(t, history.error ?? medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={() => {
          if (history.isError) void history.refetch();
          if (medicines.isError) void medicines.refetch();
        }}
      />
    );
  }
  const refill = history.data.refills.find(({ id }) => id === refillId);
  const medicine = medicines.data.find(({ id }) => id === refill?.medicineId);
  if (!refill || !medicine) {
    return (
      <ErrorState
        title={t("history.refillGone")}
        retryLabel={t("medicines.close")}
        onRetry={() => router.back()}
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
  conflict: ReturnType<typeof useEditConflict>;
  refill: Refill;
  medicine: Medicine;
  timeZone: string | null;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const today = useToday();
  const now = useNow();
  const offline = useIsOffline();
  const edit = useEditRefill();
  const remove = useDeleteRefill();
  const [refill] = useState(initialRefill);
  const [boughtBefore] = useState(() =>
    localDate(Date.parse(refill.occurredAt), timeZone ?? undefined),
  );
  const [quantity, setQuantity] = useState(() => amountField(refill.quantity, locale));
  const [boughtOn, setBoughtOn] = useState(boughtBefore);
  const [price, setPrice] = useState(() =>
    refill.priceCents === null ? "" : priceField(refill.priceCents, locale),
  );
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const currency = refill.currency ?? medicine.lastPrice?.currency ?? deviceCurrency();
  const failed = (error: unknown) =>
    error instanceof CapshugApiError && error.body.error === "medicine_changed"
      ? conflict.reload()
      : setSaveProblem(problemMessage(t, error));

  const amount = readAmount(quantity);
  const cents = price.trim() === "" ? undefined : readPriceCents(price);
  const futureDate = boughtOn > today;
  const problems: Problems =
    failedSaves > 0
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
    setSaveProblem(undefined);
    if (amount === null || amount <= 0 || cents === null || futureDate) {
      setFailedSaves(failedSaves + 1);
      return;
    }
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
    edit.mutate({ refillId: refill.id, changes }, { onSuccess: onDone, onError: failed });
  }

  function confirmDelete() {
    Alert.alert(
      t("editRefill.deleteConfirm", { name: medicine.name }),
      [
        medicine.stock === null
          ? null
          : t("editRefill.deleteStock", {
              amount: quantityText(t, locale, refill.quantity, medicine.unit),
            }),
        t("history.cannotUndo"),
      ]
        .filter(Boolean)
        .join(" "),
      [
        { text: t("medicines.cancel"), style: "cancel" },
        {
          text: t("medicines.delete"),
          style: "destructive",
          onPress: () => remove.mutate(refill.id, { onSuccess: onDone, onError: failed }),
        },
      ],
    );
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      {conflict.changedElsewhere ? <Text variant="error">{t("medicines.changed")}</Text> : null}
      {offline ? <OfflineNote>{t("history.offline")}</OfflineNote> : null}
      <Text variant="name">{medicine.name}</Text>
      <TextField
        label={howMuchLabel(t, medicine.unit, { many: "refill.howMany", much: "refill.howMuch" })}
        value={quantity}
        onChange={setQuantity}
        keyboard="decimal"
        error={problems.quantity}
      />
      <DateField
        label={t("refill.boughtOn")}
        value={boughtOn}
        onChange={setBoughtOn}
        error={problems.date}
      />
      {currency === null ? null : (
        <TextField
          label={t("refill.price", { currency: priceCurrency(currency, locale) })}
          value={price}
          onChange={setPrice}
          keyboard="decimal"
          error={problems.price}
        />
      )}
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <MainAction
        label={t("editRefill.save")}
        disabled={remove.isPending}
        loading={edit.isPending}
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
