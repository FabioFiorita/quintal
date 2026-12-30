import { isRunningLow, type Medicine } from "@capshug/contracts";
import { moreBoxesText } from "@capshug/i18n/medicine-words";
import { View } from "react-native";
import {
  AmountText,
  Bubbles,
  Button,
  Level,
  HoldMenu,
  HoldMenuLink,
  IconButton,
  Menu,
  StockText,
  SwipeRow,
  Text,
  useClock,
  useLanguage,
  useToday,
  type MenuSection,
} from "../../ui/index.ts";
import type { MedicineActions } from "./actions.ts";
import { useOtherPerson } from "../people/people.ts";
import { packOf } from "./pack.ts";
import { statusText, stockWords, type StockWords } from "./wording.ts";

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
  options,
  inGrid = false,
}: {
  medicine: Medicine;
  actions: MedicineActions;
  options: MenuSection["options"];
  inGrid?: boolean;
}) {
  const { t, locale } = useLanguage();
  const { uses24hourClock } = useClock();
  const today = useToday();
  const low = isRunningLow(medicine);
  const paused = medicine.status === "paused";
  const stock = stockWords(t, locale, medicine);
  const status = statusText(
    t,
    locale,
    uses24hourClock,
    medicine,
    today,
    useOtherPerson(medicine.personId)?.timeZone,
  );
  const swipe = [
    ...(actions.canPause(medicine)
      ? [{ label: actions.pauseLabel(medicine), onPress: () => actions.togglePause(medicine) }]
      : []),
    { label: t("medicines.archive"), onPress: () => actions.archive(medicine) },
    { label: t("medicines.delete"), danger: true, onPress: () => actions.remove(medicine) },
  ];

  const sections = [{ key: medicine.id, options }];
  const optionsLabel = t("app.optionsFor", { name: medicine.name });

  const pack = (
    <HoldMenu
      href={`/medicines/${medicine.id}`}
      title={medicine.name}
      sections={sections}
      className={`${inGrid ? "flex-1 justify-between" : ""} gap-3 rounded-2xl border border-border bg-card px-4 py-3.5`}
    >
      <View className="flex-row items-start gap-2">
        <HoldMenuLink
          label={[medicine.name, medicine.strength, stock.amount, ...stock.notes, status]
            .filter(Boolean)
            .join(", ")}
          className="-m-3 flex-1 gap-3 p-3 active:opacity-70"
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
        </HoldMenuLink>
        <View className={inGrid ? "absolute -top-1 -right-2" : ""}>
          <Menu label={optionsLabel} title={medicine.name} titleVariant="name" sections={sections}>
            {(open) => <IconButton icon="more" label={optionsLabel} onPress={open} />}
          </Menu>
        </View>
      </View>
      {low ? (
        <Button
          label={t("medicines.refill")}
          kind="secondary"
          onPress={() => actions.refill(medicine)}
        />
      ) : null}
    </HoldMenu>
  );
  return inGrid ? pack : <SwipeRow actions={swipe}>{pack}</SwipeRow>;
}
