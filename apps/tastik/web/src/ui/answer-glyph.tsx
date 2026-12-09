import { cn } from "cn";
import {
  BellOffIcon,
  CalculatorIcon,
  HouseHeartIcon,
  ShoppingBasketIcon,
  StickyNoteIcon,
  Tally5Icon,
  UserIcon,
  UserRoundSearchIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

const glyphs = {
  just_me: UserIcon,
  household: HouseHeartIcon,
  friends_or_team: UsersIcon,
  scattered: StickyNoteIcon,
  forgetting: ShoppingBasketIcon,
  losing_count: Tally5Icon,
  costs_by_hand: CalculatorIcon,
  nagging_apps: BellOffIcon,
  who_does_what: UserRoundSearchIcon,
} satisfies Record<string, LucideIcon>;

export type AnswerGlyphName = keyof typeof glyphs;

export function isAnswerGlyph(name: string): name is AnswerGlyphName {
  return Object.hasOwn(glyphs, name);
}

export function AnswerGlyph({ name, picked }: { name: AnswerGlyphName; picked: boolean }) {
  const Glyph = glyphs[name];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full",
        picked ? "bg-selected/15 text-selected" : "bg-muted text-muted-foreground",
      )}
    >
      <Glyph className="size-5" />
    </span>
  );
}
