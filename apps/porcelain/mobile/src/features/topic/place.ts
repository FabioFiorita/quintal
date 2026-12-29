import type { ChangeScope } from "@porcelain/contracts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useWideScreen } from "../../ui/index.ts";

export interface Target {
  readonly briefing?: "open" | "behind" | undefined;
  readonly claim?: string | undefined;
  readonly cite?: number | undefined;
  readonly evidence?: string | undefined;
  readonly scope?: ChangeScope | undefined;
  readonly path?: string | undefined;
  readonly commit?: string | undefined;
  readonly from?: number | undefined;
  readonly to?: number | undefined;
  readonly side?: "before" | undefined;
  readonly comment?: string | undefined;
  readonly play?: string | undefined;
}

type Written = Partial<Record<keyof Target, string>>;

const nothing: Record<keyof Target, undefined> = {
  briefing: undefined,
  claim: undefined,
  cite: undefined,
  evidence: undefined,
  scope: undefined,
  path: undefined,
  commit: undefined,
  from: undefined,
  to: undefined,
  side: undefined,
  comment: undefined,
  play: undefined,
};

const whole = (text: string | undefined) => {
  const number = Number(text);
  return Number.isInteger(number) && number > 0 ? number : undefined;
};

function readTarget({ briefing, cite, from, to, side, scope, ...rest }: Written): Target {
  return {
    ...rest,
    briefing: briefing === "open" || briefing === "behind" ? briefing : undefined,
    cite: whole(cite),
    from: whole(from),
    to: whole(to),
    side: side === "before" ? side : undefined,
    scope: scope === "working" || scope === "topic" ? scope : undefined,
  };
}

export const written = (target: Target): Written =>
  Object.fromEntries(
    Object.entries(target).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, String(value)]],
    ),
  );

export function usePlace() {
  const router = useRouter();
  const beside = useWideScreen();
  const { topicId, ...params } = useLocalSearchParams<Written & { topicId: string }>();
  const choose = (next: Target) => router.setParams({ ...nothing, ...written(next) });
  return {
    topicId,
    target: readTarget(params),
    beside,
    choose,
    prove: (next: Target) => {
      if (beside) choose(next);
      else {
        router.navigate({
          pathname: "/topics/[topicId]/proof",
          params: { topicId, ...written(next) },
        });
      }
    },
    back: () => router.back(),
  };
}
