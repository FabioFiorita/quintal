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
  user: UserIcon,
  houseHeart: HouseHeartIcon,
  users: UsersIcon,
  stickyNote: StickyNoteIcon,
  basket: ShoppingBasketIcon,
  tally: Tally5Icon,
  calculator: CalculatorIcon,
  bellOff: BellOffIcon,
  userSearch: UserRoundSearchIcon,
} satisfies Record<string, LucideIcon>;

export type AnswerGlyphName = keyof typeof glyphs;

export function AnswerGlyph({ glyph, picked }: { glyph: AnswerGlyphName; picked: boolean }) {
  const Glyph = glyphs[glyph];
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
