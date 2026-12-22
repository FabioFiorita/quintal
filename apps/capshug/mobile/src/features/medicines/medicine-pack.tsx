import { isRunningLow, type Medicine } from "@capshug/contracts";
import { useRef } from "react";
import { findNodeHandle, Pressable, View, type HostInstance } from "react-native";
import {
  AmountText,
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
import { moreBoxesText, statusText, stockWords, type StockWords } from "./wording.ts";

function PackPicture({
  medicine,
  amount,
  quiet,
  small,
}: {
  medicine: Medicine;
  amount: string | null;
  quiet: boolean;
  small: boolean;
}) {
  const { t } = useLanguage();
  const pack = packOf(medicine);
  if (pack.kind === "uncounted" || amount === null) return null;
  const label = `${medicine.name}, ${amount}`;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="flex-row flex-wrap items-center gap-x-3 gap-y-1.5"
    >
      {pack.kind === "bubbles" ? (
        <Bubbles
          full={pack.full}
          rows={pack.rows}
          color={medicine.color}
          label={label}
          quiet={quiet}
          small={small}
        />
      ) : (
        <View className="flex-1">
          <Level fraction={pack.fraction} color={medicine.color} label={label} quiet={quiet} />
        </View>
      )}
      {pack.extraBoxes > 0 ? (
        <Text variant="quiet">{moreBoxesText(t, pack.extraBoxes)}</Text>
      ) : null}
    </View>
  );
}

export function StockSummary({
  medicine,
  stock,
  status,
  quiet,
  small = false,
}: {
  medicine: Medicine;
  stock: StockWords;
  status: string | null;
  quiet: boolean;
  small?: boolean;
}) {
  const low = isRunningLow(medicine);
  return (
    <View className="gap-2">
      <PackPicture medicine={medicine} amount={stock.amount} quiet={quiet} small={small} />
      <View className="gap-0.5">
        {stock.amount ? <AmountText low={low}>{stock.amount}</AmountText> : null}
        {stock.notes.map((line) => (
          <StockText key={line} low={low}>
            {line}
          </StockText>
        ))}
        {status ? <StockText>{status}</StockText> : null}
      </View>
    </View>
  );
}

export function MedicinePack({
  medicine,
  actions,
  inGrid = false,
  onOpen,
  onActions,
}: {
  medicine: Medicine;
  actions: MedicineActions;
  inGrid?: boolean;
  onOpen: () => void;
  onActions: (anchor?: number) => void;
}) {
  const { t, locale } = useLanguage();
  const { uses24hourClock } = useClock();
  const today = useToday();
  const menuButton = useRef<HostInstance>(null);
  const openMenu = () => onActions(findNodeHandle(menuButton.current));
  const low = isRunningLow(medicine);
  const paused = medicine.status === "paused";
  const stock = stockWords(t, locale, medicine);
  const status = statusText(t, locale, uses24hourClock, medicine, today);
  const swipe = [
    ...(actions.canPause(medicine)
      ? [{ label: actions.pauseLabel(medicine), onPress: () => actions.togglePause(medicine) }]
      : []),
    { label: t("medicines.archive"), onPress: () => actions.archive(medicine) },
    { label: t("medicines.delete"), danger: true, onPress: () => actions.remove(medicine) },
  ];

  const pack = (
    <View
      className={`${inGrid ? "flex-1 justify-between" : ""} gap-3 rounded-2xl border border-border bg-card px-4 py-3.5`}
    >
      <View className="flex-row items-start gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            medicine.name,
            medicine.strength,
            stock.amount,
            ...stock.notes,
            status,
          ]
            .filter(Boolean)
            .join(", ")}
          onPress={onOpen}
          onLongPress={openMenu}
          className="flex-1 gap-3 active:opacity-70"
        >
          <View className={`gap-0.5 ${inGrid ? "pr-11" : ""}`}>
            <Text variant="name">{medicine.name}</Text>
            {medicine.strength ? <Text variant="quiet">{medicine.strength}</Text> : null}
          </View>
          <StockSummary
            medicine={medicine}
            stock={stock}
            status={status}
            quiet={paused || medicine.finished}
            small={inGrid}
          />
        </Pressable>
        <View
          ref={menuButton}
          collapsable={false}
          className={inGrid ? "absolute -top-1 -right-2" : ""}
        >
          <IconButton
            icon="more"
            label={t("medicines.actions", { name: medicine.name })}
            onPress={openMenu}
          />
        </View>
      </View>
      {low ? (
        <Button
          label={t("medicines.refill")}
          kind="secondary"
          onPress={() => actions.refill(medicine)}
        />
      ) : null}
    </View>
  );
  return inGrid ? pack : <SwipeRow actions={swipe}>{pack}</SwipeRow>;
}
