import {
  OptionCards,
  ReviewList,
  type DemoProps,
  type FormProps,
  type OptionMarkProps,
  type RevealProps,
  type ReviewRow,
  type SceneProps,
} from "@quintal/onboarding/mobile";
import { doseVerb } from "@capshug/contracts";
import { View } from "react-native";
import {
  AnswerMark,
  isAnswerGlyph,
  ReminderGlyph,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { repetitions } from "../medicine-form/draft.ts";
import {
  DoseRows,
  FormFields,
  IntervalFields,
  StockField,
  WeekdayPicker,
} from "../medicine-form/fields.tsx";
import { NameSuggestions } from "../medicine-form/name-suggestions.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { problemsOf, useFirstRun } from "./first-run.tsx";
import type { FirstRunFlow } from "./flow.ts";
import {
  HeartScene,
  MedicineScene,
  NoticeScene,
  RevealScene,
  ScheduleScene,
  StockScene,
  TakeScene,
  TodayCard,
  TodayLoop,
} from "./scenes.tsx";
import { useShowing } from "./showing.ts";

export function firstRunScene({ step, answers }: SceneProps<FirstRunFlow>) {
  switch (step) {
    case "promise":
      return <TodayLoop />;
    case "medicine":
      return <MedicineScene someone={answers.for_whom?.[0] === "someone"} />;
    case "how_often":
      return <ScheduleScene />;
    case "times":
      return <NoticeScene />;
    case "stock":
      return <StockScene />;
    case "take":
      return <TakeScene />;
    case "preparing":
      return <HeartScene />;
    case "reveal":
      return <RevealScene />;
    default:
      return null;
  }
}

export function AnswerOption({ option, picked }: OptionMarkProps<FirstRunFlow>) {
  return isAnswerGlyph(option) ? <AnswerMark name={option} picked={picked} /> : null;
}

export function FirstRunForm({ step, answers, checked }: FormProps<FirstRunFlow>) {
  const { t, locale } = useLanguage();
  const run = useFirstRun();
  const problem = problemText(t, locale, checked ? problemsOf(run.problems, step) : {});
  switch (step) {
    case "medicine":
      return (
        <View className="gap-3">
          <TextField
            label={t("onboarding.medicineName")}
            hideLabel
            value={run.draft.name}
            onChange={(name) => run.change({ ...run.draft, name })}
            error={problem("name")}
          />
          <NameSuggestions typed={run.draft.name} chosen={run.chosen} onPick={run.pick} />
          <FormFields
            form={run.draft.form}
            unit={run.draft.unit}
            onChange={(shape) => run.change({ ...run.draft, ...shape })}
          />
        </View>
      );
    case "how_often":
      return (
        <View className="gap-4">
          <OptionCards
            label={
              answers.for_whom?.[0] === "someone"
                ? t("onboarding.howOftenSomeone", { context: doseVerb(run.draft.form) })
                : t("onboarding.howOften", { context: doseVerb(run.draft.form) })
            }
            options={repetitions.map((repetition) => ({
              value: repetition,
              label: t(`onboarding.howOften.${repetition}`),
            }))}
            picked={[run.repetition]}
            many={false}
            mark={(option, picked) =>
              isAnswerGlyph(option) ? <AnswerMark name={option} picked={picked} /> : null
            }
            under={(option) =>
              option === "some_weekdays" ? (
                <WeekdayPicker
                  weekdays={run.schedule.weekdays}
                  onChange={(weekdays) => run.changeSchedule({ weekdays })}
                />
              ) : null
            }
            onChange={([picked]) => {
              const repetition = repetitions.find((one) => one === picked);
              if (repetition) run.repeat(repetition);
            }}
          />
        </View>
      );
    case "times":
      return run.repetition === "every_few_hours" ? (
        <View className="gap-3">
          <IntervalFields
            number={1}
            schedule={run.schedule}
            unit={run.draft.unit}
            problem={problem}
            onChange={run.changeSchedule}
          />
        </View>
      ) : (
        <DoseRows
          number={1}
          times={run.schedule.times}
          unit={run.draft.unit}
          problem={problem}
          onChange={(times) => run.changeSchedule({ times })}
          newKey={run.newId}
        />
      );
    case "stock":
      return (
        <StockField
          hideLabel
          value={run.draft.stock}
          unit={run.draft.unit}
          problem={problem}
          onChange={(stock) => run.change({ ...run.draft, stock })}
        />
      );
  }
}

export function TakeNudge({ checked }: DemoProps) {
  const { t } = useLanguage();
  const { taken, draft } = useFirstRun();
  return checked && !taken ? (
    <Text variant="error">{t("onboarding.takeFirst", { context: doseVerb(draft.form) })}</Text>
  ) : null;
}

const answeredBySetTimes: ReadonlySet<string> = new Set(["forgetting", "times"]);

export function FirstRunReveal({ answers }: RevealProps<FirstRunFlow>) {
  const { t } = useLanguage();
  const showing = useShowing();
  const rows: ReviewRow[] = [
    ...(showing.summary && showing.repetition !== "when_needed"
      ? [{ key: "schedule", label: showing.summary, mark: <ReminderGlyph /> }]
      : []),
    ...(showing.left
      ? [
          {
            key: "stock",
            label:
              showing.repetition === "when_needed"
                ? showing.left
                : t("onboarding.revealStock", { left: showing.left }),
          },
        ]
      : []),
    ...answers.trouble
      .filter(
        (trouble) =>
          trouble !== "stock" &&
          (showing.repetition !== "when_needed" || !answeredBySetTimes.has(trouble)),
      )
      .map((trouble) => ({ key: trouble, label: t(`onboarding.troubleReply.${trouble}`) })),
  ];
  return (
    <View className="gap-4">
      <TodayCard />
      {rows.length > 0 ? <ReviewList rows={rows} /> : null}
    </View>
  );
}
