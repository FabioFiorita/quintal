import { createElement, type ComponentType } from "react";

const answerGlyphs = {
  claude_code: "terminalWindow",
  codex: "terminal",
  t3_code: "messages",
  another: "agent",
  too_much_code: "diff",
  is_it_true: "proof",
  away: "phone",
  copying: "copy",
  losing_place: "checks",
} as const;

const hasGlyph = (option: string): option is keyof typeof answerGlyphs =>
  Object.hasOwn(answerGlyphs, option);

type AnswerGlyph = (typeof answerGlyphs)[keyof typeof answerGlyphs];

export function answerMark(Mark: ComponentType<{ glyph: AnswerGlyph; picked: boolean }>) {
  return function AnswerMark({ option, picked }: { option: string; picked: boolean }) {
    return hasGlyph(option) ? createElement(Mark, { glyph: answerGlyphs[option], picked }) : null;
  };
}
