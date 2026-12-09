import type { OptionMarkProps } from "@quintal/onboarding/mobile";
import {
  isStarterList,
  starterLists,
  type InTheWay,
  type SharedWith,
  type TastikOnboarding,
} from "@tastik/client";
import { AnswerGlyph, ListMark, type AnswerGlyphName } from "../../ui/index.ts";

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
    return <ListMark icon={icon} color={color} />;
  }
  return hasGlyph(option) ? <AnswerGlyph glyph={answerGlyphs[option]} picked={picked} /> : null;
}
