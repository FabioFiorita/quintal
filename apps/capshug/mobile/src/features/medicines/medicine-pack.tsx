import { boxesOf, isRunningLow, type Medicine } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { Pressable, View } from "react-native";
import {
  Bubbles,
  Button,
  IconButton,
  Level,
  StockText,
  SwipeRow,
  Text,
  useClock,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import type { MedicineActions } from "./actions.ts";
import { packOf } from "./pack.ts";
import { moreBoxesText, quantityText, statusText, stockLines } from "./wording.ts";

function packLevel(
  t: Translate,
  locale: Locale,
  medicine: Medicine,
  key: "medicines.packLevel" | "medicines.namedPackLevel",
) {
  const pack = packOf(medicine);
  if (pack.kind === "uncounted") return null;
  const { box, open } = boxesOf(medicine.stock ?? 0, medicine.boxSize);
  const level = t(key, {
    name: medicine.name,
    left: quantityText(t, locale, open, medicine.unit),
    total: quantityText(t, locale, box, medicine.unit),
  });
  return pack.extraBoxes > 0 ? `${level}, ${moreBoxesText(t, pack.extraBoxes)}` : level;
}

export function PackPicture({ medicine, quiet }: { medicine: Medicine; quiet: boolean }) {
  const { t, locale } = useLanguage();
  const pack = packOf(medicine);
  const label = packLevel(t, locale, medicine, "medicines.namedPackLevel");
  if (pack.kind === "uncounted" || label === null) return null;
  const more = pack.extraBoxes > 0 ? moreBoxesText(t, pack.extraBoxes) : null;
  return (
    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1.5">
      {pack.kind === "bubbles" ? (
        <Bubbles
          full={pack.full}
          rows={pack.rows}
          color={medicine.color}
          label={label}
          quiet={quiet}
        />
      ) : (
        <View className="flex-1">
          <Level fraction={pack.fraction} color={medicine.color} label={label} quiet={quiet} />
        </View>
      )}
      {more ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Text variant="quiet">{more}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function MedicinePack({
  medicine,
  actions,
  onOpen,
  onActions,
}: {
  medicine: Medicine;
  actions: MedicineActions;
  onOpen: () => void;
  onActions: () => void;
}) {
  const { t, locale } = useLanguage();
  const { uses24hourClock } = useClock();
  const today = useToday();
  const low = isRunningLow(medicine);
  const paused = medicine.status === "paused";
  const stock = stockLines(t, locale, medicine);
  const status = statusText(t, locale, uses24hourClock, medicine, today);
  const swipe = [
    ...(actions.canPause(medicine)
      ? [{ label: actions.pauseLabel(medicine), onPress: () => actions.togglePause(medicine) }]
      : []),
    { label: t("medicines.archive"), onPress: () => actions.archive(medicine) },
    { label: t("medicines.delete"), danger: true, onPress: () => actions.remove(medicine) },
  ];

  return (
    <SwipeRow actions={swipe}>
      <View
        className={`gap-3 rounded-2xl border bg-card px-4 py-3.5 ${low ? "border-running-low" : "border-border"}`}
      >
        <View className="flex-row items-start gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[
              medicine.name,
              medicine.strength,
              packLevel(t, locale, medicine, "medicines.packLevel"),
              ...stock,
              status,
            ]
              .filter(Boolean)
              .join(", ")}
            onPress={onOpen}
            onLongPress={onActions}
            className="flex-1 gap-3 active:opacity-70"
          >
            <View className="gap-0.5">
              <Text variant="name" lines={2}>
                {medicine.name}
              </Text>
              {medicine.strength ? <Text variant="quiet">{medicine.strength}</Text> : null}
            </View>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <PackPicture medicine={medicine} quiet={paused || medicine.finished} />
            </View>
            <View className="gap-0.5">
              {stock.map((line) => (
                <StockText key={line} low={low}>
                  {line}
                </StockText>
              ))}
              {status ? <StockText>{status}</StockText> : null}
            </View>
          </Pressable>
          <IconButton
            icon="more"
            label={t("medicines.actions", { name: medicine.name })}
            onPress={onActions}
          />
        </View>
        {low ? (
          <Button
            label={t("medicines.refill")}
            kind="secondary"
            onPress={() => actions.refill(medicine)}
          />
        ) : null}
      </View>
    </SwipeRow>
  );
}
