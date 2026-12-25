import { useNewId, useRecordStock } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, Button, MainAction, useLanguage, useToday } from "../../ui/index.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { formatPrice, priceField } from "../medicines/amounts.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { changeAlert } from "../medicines/change-alert.ts";
import { problemMessage } from "../medicines/problems.ts";
import { deviceCurrency } from "./currency.ts";
import { RefillFields, useRefillDraft } from "./fields.tsx";

export function RefillScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine medicineId={medicineId} title={t("refill.title")}>
      {(medicine) => <RefillForm medicine={medicine} />}
    </WithMedicine>
  );
}

function RefillForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const newId = useNewId();
  const recordStock = useRecordStock();
  const [refillId] = useState(newId);
  const today = useToday();
  const form = useRefillDraft(() => ({
    quantity: medicine.boxSize === null ? "" : writeNumber(medicine.boxSize, locale),
    boughtOn: today,
    price: "",
  }));
  const [submitted, setSubmitted] = useState(false);
  const { lastPrice } = medicine;
  const currency = lastPrice?.currency ?? deviceCurrency();
  const { typed } = form;

  function save() {
    setSubmitted(true);
    if (typed === null) return;
    haptics.tap("success");
    const { quantity, priceCents, occurredAt } = typed;
    void recordStock
      .mutateAsync({
        medicineId: medicine.id,
        movement: {
          id: refillId,
          kind: "refill",
          quantity,
          ...(priceCents === undefined || currency === null ? {} : { priceCents, currency }),
          ...(occurredAt === undefined ? {} : { occurredAt }),
        },
      })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  return (
    <ActionScreen>
      <RefillFields medicine={medicine} currency={currency} form={form} checked={submitted}>
        {lastPrice ? <SamePrice lastPrice={lastPrice} form={form} /> : null}
      </RefillFields>
      <MainAction label={t("refill.save")} onPress={save} />
    </ActionScreen>
  );
}

function SamePrice({
  lastPrice: { priceCents, currency },
  form: { draft, change },
}: {
  lastPrice: NonNullable<Medicine["lastPrice"]>;
  form: Pick<ReturnType<typeof useRefillDraft>, "draft" | "change">;
}) {
  const { t, locale } = useLanguage();
  const price = priceField(priceCents, locale);
  return draft.price === price ? null : (
    <Button
      kind="secondary"
      label={t("refill.samePrice", { price: formatPrice(priceCents, currency, locale) })}
      onPress={() => change({ price })}
    />
  );
}
