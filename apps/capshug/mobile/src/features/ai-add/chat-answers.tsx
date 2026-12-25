import type { MedicineForm } from "@capshug/contracts";
import { weekdayName } from "@capshug/i18n/dates";
import { View } from "react-native";
import {
  Button,
  ChatAnswers,
  MultiChoice,
  TimeField,
  useClock,
  useLanguage,
} from "../../ui/index.ts";
import { readNumber } from "../../ui/numbers.ts";
import { formatAmount, shownStock } from "../medicines/amounts.ts";
import { doseAmountText } from "../medicines/wording.ts";
import { onlyWhenNeeded, withAmount, withStock, type ChatMedicine, type Question } from "./chat.ts";

const usualTimes = ["06:00", "07:00", "08:00", "12:00", "18:00", "20:00", "22:00"];
const weekdays = ["1", "2", "3", "4", "5", "6", "7"];

export type Answer = (text: string, change: (medicine: ChatMedicine) => ChatMedicine) => void;

export function QuestionAnswers({
  question,
  medicine,
  picked,
  onPick,
  onAnswer,
  onType,
}: {
  question: Question;
  medicine: ChatMedicine;
  picked: readonly string[];
  onPick: (picked: string[]) => void;
  onAnswer: Answer;
  onType: (() => void) | undefined;
}) {
  const { t, locale } = useLanguage();
  switch (question.about) {
    case "name":
      return null;
    case "weekdays":
      return (
        <MultiChoice
          label={t("schedule.weekdays")}
          value={picked}
          onChange={(days) => onPick(days.sort())}
          options={weekdays.map((day) => ({
            value: day,
            label: weekdayName(locale, Number(day), "short"),
          }))}
        />
      );
    case "times":
      return (
        <TimeAnswers medicine={medicine} picked={picked} onPick={onPick} onAnswer={onAnswer} />
      );
    case "amount":
      return <AmountAnswers medicine={medicine} onAnswer={onAnswer} />;
    case "stock":
      return <StockAnswers medicine={medicine} onAnswer={onAnswer} onType={onType} />;
  }
}

function TimeAnswers({
  medicine,
  picked,
  onPick,
  onAnswer,
}: {
  medicine: ChatMedicine;
  picked: readonly string[];
  onPick: (picked: string[]) => void;
  onAnswer: Answer;
}) {
  const { t } = useLanguage();
  const clock = useClock();
  const several = medicine.draft.schedules[0]?.kind === "times";
  const pick = (times: readonly string[]) =>
    onPick(several ? [...new Set(times)].sort() : times.slice(-1));
  const label = several ? t("medicineChat.times") : t("medicineChat.askFirstTime");
  return (
    <View className="gap-2">
      <MultiChoice
        label={label}
        value={picked}
        onChange={pick}
        options={[...new Set([...usualTimes, ...picked])]
          .sort()
          .map((time) => ({ value: time, label: clock.writeTime(time) }))}
      />
      <TimeField
        label={t("medicineChat.otherTime")}
        hideLabel
        value={null}
        onChange={(time) => pick([...picked, time])}
      />
      {several ? (
        <Button
          kind="secondary"
          label={t("medicineChat.onlyWhenNeeded")}
          onPress={() => onAnswer(t("medicineChat.onlyWhenNeeded"), onlyWhenNeeded)}
        />
      ) : null}
    </View>
  );
}

function AmountAnswers({ medicine, onAnswer }: { medicine: ChatMedicine; onAnswer: Answer }) {
  const { t, locale } = useLanguage();
  const { form, unit } = medicine.draft;
  if (unit !== "count") return null;
  const take = (amount: number, one: MedicineForm, label?: string) => {
    const text = label ?? doseAmountText(t, locale, amount, { form: one, unit });
    return {
      label: text,
      onPress: () => onAnswer(text, (asked) => withAmount(asked, amount, locale, one)),
    };
  };
  const pill = form === "pill" ? [take(0.5, "pill", t("medicineChat.halfPill"))] : [];
  const capsule = medicine.formKnown ? [] : [take(1, "capsule")];
  return <ChatAnswers answers={[take(1, form), take(2, form), ...pill, ...capsule]} />;
}

function StockAnswers({
  medicine,
  onAnswer,
  onType,
}: {
  medicine: ChatMedicine;
  onAnswer: Answer;
  onType: (() => void) | undefined;
}) {
  const { t, locale } = useLanguage();
  const box = readNumber(medicine.draft.boxSize, locale);
  const usual = medicine.draft.unit === "count" ? [30, 60] : [];
  const amounts = [...new Set(box === null ? usual : [box, ...usual])].sort((a, b) => a - b);
  return (
    <ChatAnswers
      answers={[
        ...amounts.map((amount) => {
          const label = formatAmount(shownStock(amount), locale);
          return {
            label,
            onPress: () => onAnswer(label, (asked) => withStock(asked, amount, locale)),
          };
        }),
        ...(onType ? [{ label: t("medicineChat.otherAmount"), onPress: onType }] : []),
        {
          label: t("medicineChat.dontCount"),
          onPress: () =>
            onAnswer(t("medicineChat.dontCount"), (asked) => withStock(asked, null, locale)),
        },
      ]}
    />
  );
}
