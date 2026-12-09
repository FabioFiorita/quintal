import type { OptionMarkProps } from "@quintal/onboarding/web";
import {
  answerIcons,
  hasAnswerIcon,
  isStarterList,
  starterLists,
  type TastikOnboarding,
} from "@tastik/client";
import { AnswerGlyph } from "../../ui/answer-glyph.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";

export function AnswerMark({ step, option, picked }: OptionMarkProps<TastikOnboarding>) {
  if (step === "lists_most" && isStarterList(option)) {
    const { icon, color } = starterLists[option];
    return <ListBadge glyph={icon} tone={color} />;
  }
  return hasAnswerIcon(option) ? <AnswerGlyph glyph={answerIcons[option]} picked={picked} /> : null;
}
