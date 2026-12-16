import { useNewId, useRecordStock } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  DateField,
  ActionScreen,
  MainAction,
  Text,
  TextField,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import {
  amountField,
  formatPrice,
  priceField,
  readAmount,
  readPriceCents,
} from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { changeAlert } from "../medicines/change-alert.ts";
import { problemMessage } from "../medicines/problems.ts";
import { howMuchLabel } from "../medicines/wording.ts";
import { deviceCurrency, priceCurrency } from "./currency.ts";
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
}

function RefillForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const newId = useNewId();
  const recordStock = useRecordStock();
  const [refillId] = useState(newId);
  const today = useToday();
  const [quantity, setQuantity] = useState(() =>
    medicine.boxSize === null ? "" : amountField(medicine.boxSize, locale),
  );
  const [boughtOn, setBoughtOn] = useState(today);
  const [price, setPrice] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const currency = medicine.lastPrice?.currency ?? deviceCurrency();
  const lastPrice = medicine.lastPrice ? priceField(medicine.lastPrice.priceCents, locale) : null;

  const amount = readAmount(quantity);
  const priceCents = price.trim() === "" ? undefined : readPriceCents(price);
  const futureDate = boughtOn > today;
  const problems: Problems = submitted
    ? {
        quantity: amount === null || amount <= 0 ? t("refill.invalidQuantity") : undefined,
        date: futureDate ? t("refill.invalidDate") : undefined,
        price:
          priceCents === null
            ? t("refill.invalidPrice", { example: priceField(2490, locale) })
            : undefined,
      }
    : {};

  function save() {
    setSubmitted(true);
    if (amount === null || amount <= 0 || priceCents === null || futureDate) return;
    haptics.tap("success");
    const occurredAt = purchasedAt(boughtOn, today);
    void recordStock
      .mutateAsync({
        medicineId: medicine.id,
        movement: {
          id: refillId,
          kind: "refill",
          quantity: amount,
          ...(priceCents === undefined || currency === null ? {} : { priceCents, currency }),
          ...(occurredAt === undefined ? {} : { occurredAt }),
        },
      })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  return (
    <ActionScreen>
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
        <>
          <TextField
            label={t("refill.price", { currency: priceCurrency(currency, locale) })}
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
      <MainAction label={t("refill.save")} onPress={save} />
    </ActionScreen>
  );
}
