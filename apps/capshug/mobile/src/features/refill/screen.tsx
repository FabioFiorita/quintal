import { useNewId, useRecordStock } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Button,
  DateField,
  FormScreen,
  Text,
  TextField,
  unreadable,
  useLanguage,
  useToday,
  writeDate,
  type Typed,
} from "../../ui/index.ts";
import { formatPrice, priceField, readAmount, readPriceCents } from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/medicine-form.tsx";
import { problemMessage } from "../medicines/problems.ts";
import { howMuchLabel } from "../medicines/wording.ts";
import { deviceCurrency } from "./currency.ts";
import { purchasedAt } from "./purchased-at.ts";

export function RefillScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine medicineId={medicineId} title={t("refill.title")}>
      {(medicine) => <RefillForm medicine={medicine} />}
    </WithMedicine>
  );
}

interface Problems {
  quantity?: string;
  date?: string;
  price?: string;
  saving?: string;
}

function RefillForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const recordStock = useRecordStock();
  const [refillId] = useState(newId);
  const today = useToday();
  const [quantity, setQuantity] = useState("");
  const [boughtOn, setBoughtOn] = useState<Typed<string>>(today);
  const [price, setPrice] = useState("");
  const [problems, setProblems] = useState<Problems>({});
  const currency = medicine.lastPrice?.currency ?? deviceCurrency();
  const lastPrice = medicine.lastPrice ? priceField(medicine.lastPrice.priceCents, locale) : null;

  function save() {
    const amount = readAmount(quantity);
    const priceCents = price.trim() === "" ? undefined : readPriceCents(price);
    const validDate =
      boughtOn !== null && boughtOn !== unreadable && boughtOn <= today ? boughtOn : null;
    const found: Problems = {
      quantity: amount === null || amount <= 0 ? t("refill.invalidQuantity") : undefined,
      date:
        validDate === null
          ? t("refill.invalidDate", { example: writeDate(today, locale) })
          : undefined,
      price:
        priceCents === null
          ? t("refill.invalidPrice", { example: priceField(2490, locale) })
          : undefined,
    };
    setProblems(found);
    if (amount === null || amount <= 0 || priceCents === null || validDate === null) return;
    const occurredAt = purchasedAt(validDate, today);
    recordStock.mutate(
      {
        medicineId: medicine.id,
        movement: {
          id: refillId,
          kind: "refill",
          quantity: amount,
          ...(priceCents === undefined || currency === null ? {} : { priceCents, currency }),
          ...(occurredAt === undefined ? {} : { occurredAt }),
        },
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => setProblems({ saving: problemMessage(t, error) }),
      },
    );
  }

  return (
    <FormScreen>
      <Text variant="heading">{medicine.name}</Text>
      <TextField
        label={howMuchLabel(t, medicine.unit, { many: "refill.howMany", much: "refill.howMuch" })}
        value={quantity}
        onChange={setQuantity}
        keyboard="decimal"
        error={problems.quantity}
        autoFocus
      />
      <DateField
        label={t("refill.boughtOn")}
        value={boughtOn}
        onChange={setBoughtOn}
        error={problems.date}
      />
      {currency === null ? null : (
        <>
          <TextField
            label={t("refill.price", { currency })}
            value={price}
            onChange={setPrice}
            keyboard="decimal"
            error={problems.price}
          />
          {medicine.lastPrice && lastPrice !== null && price !== lastPrice ? (
            <Button
              kind="secondary"
              label={t("refill.samePrice", {
                price: formatPrice(
                  medicine.lastPrice.priceCents,
                  medicine.lastPrice.currency,
                  locale,
                ),
              })}
              onPress={() => setPrice(lastPrice)}
            />
          ) : null}
        </>
      )}
      {problems.saving ? <Text variant="error">{problems.saving}</Text> : null}
      <Button label={t("refill.save")} disabled={recordStock.isPending} onPress={save} />
    </FormScreen>
  );
}
