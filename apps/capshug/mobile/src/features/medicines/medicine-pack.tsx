import type { Medicine } from "@capshug/contracts";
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
import { courseEndOf } from "./course.ts";
import { packOf } from "./pack.ts";
import { isRunningLow, runsOut } from "./supply.ts";
import { courseEndText, leftText, pausedText, quantityText, runsOutText } from "./wording.ts";

function PackPicture({ medicine, quiet }: { medicine: Medicine; quiet: boolean }) {
  const { t, locale } = useLanguage();
  const pack = packOf(medicine);
  if (pack.kind === "uncounted") return null;
  const label = t("medicines.packLevel", {
    left: quantityText(t, locale, Math.max(medicine.stock ?? 0, 0), medicine.unit),
    total: quantityText(
      t,
      locale,
      Math.max(medicine.packSize ?? 0, medicine.stock ?? 0),
      medicine.unit,
    ),
  });
  return pack.kind === "bubbles" ? (
    <Bubbles
      full={pack.full}
      popped={pack.popped}
      color={medicine.color}
      label={label}
      quiet={quiet}
    />
  ) : (
    <Level fraction={pack.fraction} color={medicine.color} label={label} quiet={quiet} />
  );
}

export function MedicinePack({
  medicine,
  actions,
  onActions,
}: {
  medicine: Medicine;
  actions: MedicineActions;
  onActions: () => void;
}) {
  const { t, locale } = useLanguage();
  const { uses24hourClock } = useClock();
  const today = useToday();
  const low = isRunningLow(medicine);
  const out = runsOut(medicine);
  const end = courseEndOf(medicine, today);
  const paused = medicine.status === "paused";
  const pack = packOf(medicine);
  const stock =
    medicine.stock === null
      ? t("medicines.notCounting")
      : out?.kind === "ranOut"
        ? runsOutText(t, out)
        : [
            pack.kind === "level" || !out
              ? leftText(t, locale, medicine.stock, medicine.unit)
              : null,
            out ? runsOutText(t, out) : null,
          ]
            .filter(Boolean)
            .join(" · ");
  const status = paused
    ? pausedText(t, locale, uses24hourClock, medicine.pause?.endsAt ?? null)
    : end
      ? courseEndText(t, locale, end)
      : null;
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
          <Pressable onLongPress={onActions} className="flex-1 gap-3">
            <View className="gap-0.5">
              <Text variant="heading" lines={2}>
                {medicine.name}
              </Text>
              {medicine.strength ? <Text variant="quiet">{medicine.strength}</Text> : null}
            </View>
            <PackPicture medicine={medicine} quiet={paused || medicine.finished} />
            <View className="gap-0.5">
              <StockText low={low}>{stock}</StockText>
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
