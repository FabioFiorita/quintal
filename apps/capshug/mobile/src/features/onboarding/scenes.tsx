import { doseVerb, type DoseVerb, isoWeekday } from "@capshug/contracts";
import { ScenePanel } from "@quintal/onboarding/mobile";
import { weekdayName } from "@capshug/i18n/dates";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Bubbles,
  CapsuleHeart,
  Enter,
  Icon,
  Level,
  MedicineMark,
  Text,
  useBeats,
  useClock,
  useLanguage,
  useLoop,
  type MarkForm,
  type MarkColor,
} from "../../ui/index.ts";
import type { Pack } from "../medicines/pack.ts";
import { useFirstRun } from "./first-run.tsx";
import { useShowing } from "./showing.ts";

function TakenBadge({ verb }: { verb: DoseVerb }) {
  const { t } = useLanguage();
  return (
    <View className="min-h-9 flex-row items-center gap-1.5 rounded-full bg-mark-green/15 px-3">
      <View className="size-5 items-center justify-center rounded-full bg-mark-green">
        <Icon name="check" size={12} bold tone="onTick" />
      </View>
      <Text variant="label">{t("onboarding.taken", { context: verb })}</Text>
    </View>
  );
}

function TakeLook({ label }: { label: string }) {
  return (
    <View className="min-h-9 items-center justify-center rounded-full bg-primary px-4">
      <Text variant="action">{label}</Text>
    </View>
  );
}

const welcomeRows = [
  { time: "08:00", name: "first", form: "pill", color: "violet" },
  { time: "12:00", name: "second", form: "pill", color: "teal" },
  { time: "20:00", name: "third", form: "capsule", color: "amber" },
] as const satisfies readonly {
  time: string;
  name: "first" | "second" | "third";
  form: MarkForm;
  color: MarkColor;
}[];

const beat = 1400;

function TodayRound() {
  const { t } = useLanguage();
  const clock = useClock();
  const done = useBeats(welcomeRows.length, beat);
  const total = welcomeRows.length;
  const progress = t("onboarding.welcome.progress", { done, total });
  return (
    <ScenePanel>
      <View className="gap-2 rounded-3xl border border-border bg-card px-4 pt-3.5 pb-1">
        <View className="flex-row items-center justify-between">
          <Text variant="heading">{t("today.title")}</Text>
          <Text variant="section">{progress}</Text>
        </View>
        <Level fraction={done / total} color="green" label={progress} />
        {welcomeRows.map((row, index) => (
          <View
            key={row.name}
            className={`min-h-16 flex-row items-center gap-3 py-2 ${index > 0 ? "border-t border-border" : ""}`}
          >
            <MedicineMark form={row.form} color={row.color} />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="label" lines={1}>
                {t(`onboarding.welcome.${row.name}`)}
              </Text>
              <Text variant="quiet" lines={1}>
                {`${clock.writeTime(row.time)}  ${t(`onboarding.welcome.${row.name}Detail`)}`}
              </Text>
            </View>
            {index < done ? (
              <Enter from="small" spring>
                <TakenBadge verb={doseVerb()} />
              </Enter>
            ) : (
              <TakeLook label={t("today.take", { context: doseVerb() })} />
            )}
          </View>
        ))}
      </View>
      <View className="min-h-28 flex-row items-center justify-center gap-3">
        {done === total ? (
          <>
            <Enter from="small" spring>
              <CapsuleHeart width={96} delay={300} />
            </Enter>
            <Enter delay={250} from="start">
              <Text variant="heading">{t("onboarding.welcome.allDone")}</Text>
            </Enter>
          </>
        ) : null}
      </View>
    </ScenePanel>
  );
}

function TodayLoop() {
  const round = useLoop(beat * welcomeRows.length + 2600);
  return <TodayRound key={round} />;
}

function PackPicture({ pack, label, pops }: { pack: Pack; label: string; pops?: boolean }) {
  const { draft } = useFirstRun();
  switch (pack.kind) {
    case "uncounted":
      return null;
    case "bubbles":
      return (
        <Bubbles full={pack.full} rows={pack.rows} color={draft.color} label={label} pops={pops} />
      );
    case "level":
      return <Level fraction={pack.fraction} color={draft.color} label={label} />;
  }
}

function MedicineRow({
  time,
  detail,
  right,
}: {
  time?: string;
  detail: string;
  right?: ReactNode;
}) {
  const { t } = useLanguage();
  const { draft } = useFirstRun();
  const { name } = useShowing();
  return (
    <View className="flex-row items-center gap-3">
      <MedicineMark form={draft.form} color={draft.color} />
      <View className="min-w-0 flex-1 gap-0.5">
        {time ? <Text variant="section">{time}</Text> : null}
        <Text variant="name" lines={2}>
          {name || t("onboarding.medicineEmpty")}
        </Text>
        {detail ? (
          <Text variant="quiet" lines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <View className="gap-3 rounded-2xl border border-border bg-card p-4">{children}</View>;
}

function MedicineScene() {
  const showing = useShowing();
  return (
    <ScenePanel>
      <Card>
        <MedicineRow detail={showing.detail} />
        {showing.name === "" ? (
          <View className="h-9 self-stretch rounded-xl border-2 border-dashed border-border" />
        ) : null}
      </Card>
    </ScenePanel>
  );
}

const weekdays = [1, 2, 3, 4, 5, 6, 7] as const;

function ScheduleScene() {
  const { locale } = useLanguage();
  const { schedule } = useFirstRun();
  const showing = useShowing();
  const daily = showing.repetition === "every_day" || showing.repetition === "every_few_hours";
  const picked = schedule.weekdays.length > 0 ? schedule.weekdays : [isoWeekday(schedule.startsOn)];
  return (
    <ScenePanel>
      <Card>
        <MedicineRow detail={showing.summary ?? showing.detail} />
        {showing.repetition === "when_needed" ? null : (
          <View className="flex-row justify-between" aria-hidden>
            {weekdays.map((day) => {
              const on = daily || picked.includes(day);
              return (
                <View key={day} className="items-center gap-1.5">
                  <Text variant="section">{weekdayName(locale, day, "narrow")}</Text>
                  <View
                    className={`size-7 rounded-full ${on ? "bg-selected" : "border-2 border-dashed border-border"}`}
                  />
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </ScenePanel>
  );
}

function Notice({ when, delay = 0 }: { when: string; delay?: number }) {
  const { t } = useLanguage();
  const { draft, caredFor } = useFirstRun();
  const showing = useShowing();
  const name = showing.name || t("onboarding.welcome.first");
  return (
    <View className="gap-1.5 rounded-2xl bg-card px-3.5 py-3">
      <View className="flex-row items-center gap-2">
        <View className="size-6 items-center justify-center overflow-hidden rounded-md bg-selected/15">
          <CapsuleHeart width={20} delay={delay} />
        </View>
        <View className="flex-1">
          <Text variant="section">{t("app.title")}</Text>
        </View>
        <Text variant="quiet">{when}</Text>
      </View>
      <Text variant="label">
        {caredFor
          ? t("reminders.dueForOne", { person: caredFor, name, context: doseVerb(draft.form) })
          : t("reminders.dueOne", { name, context: doseVerb(draft.form) })}
      </Text>
      <Text variant="quiet">{showing.detail}</Text>
    </View>
  );
}

function ForWhomScene() {
  const { t } = useLanguage();
  return (
    <View className="overflow-hidden rounded-3xl bg-primary px-4 py-6">
      <Notice when={t("onboarding.now")} delay={300} />
    </View>
  );
}

function NoticeScene() {
  const { t } = useLanguage();
  const showing = useShowing();
  const time = showing.next ? showing.writeTime(showing.next) : "";
  return (
    <View className="gap-5 overflow-hidden rounded-3xl bg-primary px-4 pt-6 pb-8">
      <Text variant="clock" center>
        {time}
      </Text>
      <Enter key={time} delay={120} from="above" spring>
        <Notice when={t("onboarding.now")} delay={300} />
      </Enter>
    </View>
  );
}

function StockScene() {
  const showing = useShowing();
  const pack = showing.pack(false);
  return (
    <ScenePanel>
      <Card>
        <MedicineRow detail={showing.left ?? showing.detail} />
        {pack.kind === "uncounted" ? (
          <View className="h-9 self-stretch rounded-xl border-2 border-dashed border-border" />
        ) : (
          <PackPicture pack={pack} label={showing.left ?? ""} />
        )}
      </Card>
    </ScenePanel>
  );
}

function TakeScene() {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const { draft, taken, take } = useFirstRun();
  const showing = useShowing();
  const time = showing.next ? showing.writeTime(showing.next) : t("onboarding.whenNeeded");
  const takeLabel = t("today.take", { context: doseVerb(draft.form) });
  return (
    <ScenePanel>
      <Card>
        <MedicineRow
          time={time}
          detail={showing.repetition === "when_needed" ? "" : showing.detail}
          right={
            taken ? (
              <Enter from="small" spring>
                <TakenBadge verb={doseVerb(draft.form)} />
              </Enter>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${takeLabel} ${showing.name}`}
                onPress={() => {
                  haptics.tap("success");
                  take();
                }}
                className="active:opacity-80"
              >
                <TakeLook label={takeLabel} />
              </Pressable>
            )
          }
        />
        <PackPicture
          pack={showing.pack(taken)}
          label={(taken ? showing.leftAfterDose : showing.left) ?? ""}
          pops
        />
      </Card>
      <View className="items-center gap-3">
        <View className={taken ? "" : "opacity-30"}>
          <CapsuleHeart key={taken ? "hug" : "apart"} width={180} delay={200} apart={!taken} />
        </View>
        {taken ? (
          <Enter delay={550} from="below">
            <Text variant="section">
              {showing.next
                ? t("today.takenAt", { time, context: doseVerb(draft.form) })
                : t("onboarding.taken", { context: doseVerb(draft.form) })}
            </Text>
          </Enter>
        ) : (
          <View className="h-5" />
        )}
      </View>
    </ScenePanel>
  );
}

export function HeartScene() {
  return (
    <ScenePanel>
      <View className="items-center">
        <CapsuleHeart width={120} delay={200} />
      </View>
    </ScenePanel>
  );
}

function RevealScene() {
  const showing = useShowing();
  if (showing.repetition === "when_needed") return <HeartScene />;
  return (
    <View className="flex-row items-center gap-3">
      <CapsuleHeart width={72} delay={200} />
      <View className="min-w-0 flex-1 overflow-hidden rounded-3xl bg-primary p-3">
        <Enter delay={500} from="above" spring>
          <Notice when={showing.next ? showing.writeTime(showing.next) : ""} delay={700} />
        </Enter>
      </View>
    </View>
  );
}

export function TodayCard() {
  const { t } = useLanguage();
  const showing = useShowing();
  const time = showing.next ? showing.writeTime(showing.next) : t("onboarding.whenNeeded");
  return (
    <Card>
      <MedicineRow
        time={time}
        detail={showing.repetition === "when_needed" ? "" : showing.detail}
      />
      <PackPicture pack={showing.pack(false)} label={showing.left ?? ""} />
    </Card>
  );
}

export const firstRunScenes = {
  promise: TodayLoop,
  for_whom: ForWhomScene,
  medicine: MedicineScene,
  how_often: ScheduleScene,
  times: NoticeScene,
  stock: StockScene,
  take: TakeScene,
  reveal: RevealScene,
};
