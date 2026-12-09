import type { OptionMarkProps } from "@quintal/onboarding/mobile";
import { starterLists, type TastikOnboarding } from "@tastik/client";
import { AnswerGlyph, isAnswerGlyph, ListMark } from "../../ui/index.ts";

function isStarterList(option: string): option is keyof typeof starterLists {
  return Object.hasOwn(starterLists, option);
}

export function AnswerMark({ step, option, picked }: OptionMarkProps<TastikOnboarding>) {
  if (step === "lists_most" && isStarterList(option)) {
    const { icon, color } = starterLists[option];
    return <ListMark icon={icon} color={color} />;
  }
  return isAnswerGlyph(option) ? <AnswerGlyph name={option} picked={picked} /> : null;
}
