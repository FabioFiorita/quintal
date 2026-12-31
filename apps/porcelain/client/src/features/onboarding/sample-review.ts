import type { Token, TokenKind } from "@porcelain/contracts/rules";
import type { Translate } from "@porcelain/i18n";
import { useAt } from "@quintal/ui/hooks/use-render-again-at";
import {
  createContext,
  createElement,
  use,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { agentName, type FirstRunAnswers } from "./flow.ts";

export const sampleSteps = ["frees_table", "tells_guest", "refuses_late"] as const;
export const wrongStep = "refuses_late";
export type SampleStep = (typeof sampleSteps)[number];
export type SampleMark = "unchecked" | "right" | "alert";

const line = (...parts: readonly (string | readonly [string, TokenKind])[]): readonly Token[] =>
  parts.map((part) =>
    typeof part === "string" ? { text: part, kind: "plain" } : { text: part[0], kind: part[1] },
  );
const freesTable = line(["freeTable", "function"], "(booking);");
const refusesLate = line(
  ["if", "keyword"],
  " (",
  ["isLate", "function"],
  "(booking)) ",
  ["refuse", "function"],
  "();",
);

const snippet = (...tokens: readonly (readonly Token[])[]) => ({
  tokens,
  code: tokens.map((parts) => parts.map(({ text }) => text).join("")).join("\n"),
});

export const sampleCode = {
  wrong: snippet(freesTable, refusesLate),
  fixed: snippet(refusesLate, freesTable),
};

export function sampleReviewWords(t: Translate) {
  const steps: Record<SampleStep, string> = {
    frees_table: t("onboarding.sample.freesTable"),
    tells_guest: t("onboarding.sample.tellsGuest"),
    refuses_late: t("onboarding.sample.refusesLate"),
  };
  return { title: t("onboarding.sample.title"), steps };
}

export interface SampleReviewProps {
  readonly marks: Readonly<Record<SampleStep, SampleMark>>;
  readonly alert: "closed" | "waiting" | "shown";
  readonly onOpen?: () => void;
  readonly children?: ReactNode;
}

const beat = 900;
const beats = 4;
export const sampleRoundLasts = beat * beats + 3600;

function sampleReviewAt(at: number): SampleReviewProps {
  const from = (turn: number, mark: SampleMark) => (at >= turn ? mark : "unchecked");
  return {
    marks: {
      frees_table: from(1, "right"),
      tells_guest: from(2, "right"),
      refuses_late: from(3, "alert"),
    },
    alert: at >= beats ? "shown" : "waiting",
  };
}

export function sampleRound(
  Review: ComponentType<SampleReviewProps>,
  useBeats: (count: number, every: number) => number,
) {
  return function SampleRound() {
    return createElement(Review, sampleReviewAt(useBeats(beats, beat)));
  };
}

const answerTakes = 1800;

interface Tried {
  readonly stage: "closed" | "opened" | "sent" | "answered";
  readonly answersAt: number | null;
}

const TryContext = createContext<[Tried, (tried: Tried) => void] | undefined>(undefined);

export function TryReviewProvider({ children }: { children: ReactNode }) {
  const state = useState<Tried>({ stage: "closed", answersAt: null });
  return createElement(TryContext.Provider, { value: state }, children);
}

function useTried() {
  const tried = use(TryContext);
  if (tried === undefined) throw new Error("Wrap the first run in TryReviewProvider.");
  return tried;
}

export function useFirstRunStepDone() {
  const [{ stage }] = useTried();
  return (step: string) => step !== "try_review" || stage === "sent" || stage === "answered";
}

export function useTryReview(t: Translate, answers: FirstRunAnswers) {
  const [{ stage, answersAt }, setTried] = useTried();
  useAt(answersAt, () => setTried({ stage: "answered", answersAt: null }));
  const closed = stage === "closed";
  const review: SampleReviewProps = {
    marks: {
      frees_table: "right",
      tells_guest: "right",
      refuses_late: stage === "answered" ? "right" : "alert",
    },
    alert: closed ? "closed" : "shown",
    onOpen: closed ? () => setTried({ stage: "opened", answersAt: null }) : undefined,
  };
  return {
    stage,
    review,
    waiting: t("onboarding.sample.waiting", { agent: agentName(t, answers) }),
    send: () => setTried({ stage: "sent", answersAt: Date.now() + answerTakes }),
  };
}
