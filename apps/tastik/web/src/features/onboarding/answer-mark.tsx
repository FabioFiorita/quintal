import type { OptionMarkProps } from "@quintal/onboarding/web";
import { starterLists, type TastikOnboarding } from "@tastik/client";
import { AnswerGlyph, isAnswerGlyph } from "../../ui/answer-glyph.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";

function isStarterList(option: string): option is keyof typeof starterLists {
  return Object.hasOwn(starterLists, option);
}

export function AnswerMark({ step, option, picked }: OptionMarkProps<TastikOnboarding>) {
  if (step === "lists_most" && isStarterList(option)) {
    const { icon, color } = starterLists[option];
    return <ListBadge glyph={icon} tone={color} />;
  }
  return isAnswerGlyph(option) ? <AnswerGlyph name={option} picked={picked} /> : null;
}
