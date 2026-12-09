import type { OptionMarkProps } from "@quintal/onboarding/web";
import {
  isStarterList,
  starterLists,
  type InTheWay,
  type SharedWith,
  type TastikOnboarding,
} from "@tastik/client";
import { AnswerGlyph, type AnswerGlyphName } from "../../ui/answer-glyph.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";

const answerGlyphs = {
  just_me: "user",
  household: "houseHeart",
  friends_or_team: "users",
  scattered: "stickyNote",
  forgetting: "basket",
  losing_count: "tally",
  costs_by_hand: "calculator",
  nagging_apps: "bellOff",
  who_does_what: "userSearch",
} as const satisfies Record<SharedWith | InTheWay, AnswerGlyphName>;

function hasGlyph(option: string): option is keyof typeof answerGlyphs {
  return Object.hasOwn(answerGlyphs, option);
}

export function AnswerMark({ step, option, picked }: OptionMarkProps<TastikOnboarding>) {
  if (step === "lists_most" && isStarterList(option)) {
    const { icon, color } = starterLists[option];
    return <ListBadge glyph={icon} tone={color} />;
  }
  return hasGlyph(option) ? <AnswerGlyph glyph={answerGlyphs[option]} picked={picked} /> : null;
}
