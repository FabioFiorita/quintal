import { listAsked, reviewLists, type ReviewList } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRoomyScreen } from "../../ui/index.ts";
import { views, type TopicView } from "./views.ts";

export interface Target {
  readonly list?: ReviewList | undefined;
  readonly briefing?: "open" | "behind" | undefined;
  readonly claim?: string | undefined;
  readonly cite?: number | undefined;
  readonly evidence?: string | undefined;
  readonly scope?: ChangeScope | undefined;
  readonly path?: string | undefined;
  readonly commit?: string | undefined;
  readonly answer?: string | undefined;
  readonly from?: number | undefined;
  readonly to?: number | undefined;
}

type Written = Partial<Record<keyof Target | "view", string>>;

const nothing: Record<keyof Target, undefined> = {
  list: undefined,
  briefing: undefined,
  claim: undefined,
  cite: undefined,
  evidence: undefined,
  scope: undefined,
  path: undefined,
  commit: undefined,
  answer: undefined,
  from: undefined,
  to: undefined,
};

const whole = (text: string | undefined) => {
  const number = Number(text);
  return Number.isInteger(number) && number > 0 ? number : undefined;
};

function readPlace({ list, briefing, cite, from, to, scope, view, ...rest }: Written) {
  const open = views.find((one) => one === view) ?? ("review" satisfies TopicView);
  const asked = reviewLists.find((one) => one === list);
  return {
    view: open,
    target: {
      ...rest,
      list: open === "review" ? listAsked({ ...rest, list: asked }) : undefined,
      briefing: briefing === "open" || briefing === "behind" ? briefing : undefined,
      cite: whole(cite),
      from: whole(from),
      to: whole(to),
      scope: scope === "working" || scope === "topic" ? scope : undefined,
    } satisfies Target,
  };
}

const written = (target: Target): Written =>
  Object.fromEntries(
    Object.entries(target).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, String(value)]],
    ),
  );

export function usePlace() {
  const router = useRouter();
  const beside = useRoomyScreen();
  const { topicId, ...params } = useLocalSearchParams<Written & { topicId: string }>();
  const { view, target } = readPlace(params);
  const choose = (next: Target) =>
    router.setParams({ ...nothing, ...written({ list: target.list, ...next }) });
  return {
    topicId,
    view,
    target,
    beside,
    choose,
    look: (next: TopicView) => router.setParams({ ...nothing, view: next }),
    prove: (next: Target) => {
      if (beside) choose(next);
      else {
        router.navigate({
          pathname: "/topics/[topicId]/proof",
          params: { topicId, view, ...written({ list: target.list, ...next }) },
        });
      }
    },
    back: () => router.back(),
  };
}
