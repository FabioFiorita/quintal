import type { OptionMarkProps } from "@quintal/onboarding/mobile";
import {
  answerIcons,
  hasAnswerIcon,
  isStarterList,
  starterLists,
  type TastikOnboarding,
} from "@tastik/client";
import { AnswerGlyph, ListMark } from "../../ui/index.ts";

export function AnswerMark({ step, option, picked }: OptionMarkProps<TastikOnboarding>) {
  if (step === "lists_most" && isStarterList(option)) {
    const { icon, color } = starterLists[option];
    return <ListMark icon={icon} color={color} />;
  }
  return hasAnswerIcon(option) ? <AnswerGlyph glyph={answerIcons[option]} picked={picked} /> : null;
}
