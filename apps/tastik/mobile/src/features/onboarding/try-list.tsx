import { ScenePanel } from "@quintal/onboarding/mobile";
import {
  starterList,
  starterListWords,
  starterLists,
  type StarterListName,
  type StarterList,
} from "@tastik/client";
import type { Stage } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { createContext, use, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Checkbox, ListMark, Pill, Row, Rows, Stepper, Text, useLanguage } from "../../ui/index.ts";
import { StageCircle } from "../list/stage-circle.tsx";

type TryItem = {
  item: StarterList["items"][number]["item"];
  done: boolean;
  count?: number | undefined;
  amount?: number | undefined;
  stage?: Stage | undefined;
};
type Tries = { tried: boolean; lists: Partial<Record<StarterListName, readonly TryItem[]>> };

const TryContext = createContext<[Tries, (tries: Tries) => void] | undefined>(undefined);

export function TryListProvider({ children }: { children: ReactNode }) {
  const state = useState<Tries>({ tried: false, lists: {} });
  return <TryContext value={state}>{children}</TryContext>;
}

function useTries() {
  const tries = use(TryContext);
  if (tries === undefined) throw new Error("Wrap the first run in TryListProvider.");
  return tries;
}

export function useTriedList() {
  return useTries()[0].tried;
}

function startingItems(name: StarterListName): readonly TryItem[] {
  return starterList({ lists_most: [name], shares_with: [] }).items.map((entry) => {
    const values: { item: string; done?: boolean; count?: number; amount?: number; stage?: Stage } =
      entry;
    return {
      item: entry.item,
      done: values.done ?? false,
      count: values.count,
      amount: values.amount,
      stage: values.stage,
    };
  });
}

export function TryNudge({ checked }: { checked: boolean }) {
  const { t } = useLanguage();
  const tried = useTriedList();
  return checked && !tried ? <Text variant="error">{t("onboarding.demo.nudge")}</Text> : null;
}

export function TryListScene({ name }: { name: StarterListName }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const [tries, setTries] = useTries();
  const words = starterListWords(t);
  const number = numbers(locale);
  const { kind, icon, color } = starterLists[name];
  const items = tries.lists[name] ?? startingItems(name);
  const change = (index: number, changes: Partial<TryItem>, tap: "tick" | "step") => {
    haptics.tap(tap);
    setTries({
      tried: true,
      lists: {
        ...tries.lists,
        [name]: items.map((item, at) => (at === index ? { ...item, ...changes } : item)),
      },
    });
  };
  const done = items.filter((item) =>
    kind === "kanban" ? item.stage === "done" : item.done,
  ).length;
  const total = items.reduce(
    (sum, item) => (item.amount !== undefined && !item.done ? sum + item.amount : sum),
    0,
  );

  return (
    <ScenePanel>
      <View className="flex-row items-center gap-3 px-1">
        <ListMark icon={icon} color={color} size="small" />
        <Text variant="label" lines={1}>
          {words.names[name]}
        </Text>
        <View className="flex-1" />
        <Text variant="quiet">
          {kind === "calculator"
            ? `${t("try.total")} ${number(total)}`
            : t("try.progress", { done, total: items.length })}
        </Text>
      </View>
      <Rows>
        {items.map((item, index) => {
          const label = words.items[item.item];
          const stage: Stage = item.stage ?? "todo";
          return (
            <Row key={item.item}>
              {kind === "kanban" ? (
                <StageCircle
                  name={label}
                  stage={stage}
                  onAdvance={(next) => change(index, { stage: next }, "tick")}
                />
              ) : (
                <Checkbox
                  checked={item.done}
                  label={label}
                  onChange={(checked) => change(index, { done: checked }, "tick")}
                />
              )}
              <View className="flex-1 py-2">
                <Text struck={kind === "kanban" ? stage === "done" : item.done} lines={1}>
                  {label}
                </Text>
                {kind === "kanban" ? <Text variant="quiet">{t(`try.stage.${stage}`)}</Text> : null}
              </View>
              {item.count !== undefined ? (
                <Stepper
                  value={item.count}
                  display={number(item.count)}
                  step={1}
                  min={0}
                  max={99}
                  fewerLabel={t("try.fewer", { name: label })}
                  moreLabel={t("try.more", { name: label })}
                  onChange={(count) => change(index, { count }, "step")}
                />
              ) : null}
              {item.amount !== undefined ? <Pill label={number(item.amount)} /> : null}
            </Row>
          );
        })}
      </Rows>
    </ScenePanel>
  );
}
