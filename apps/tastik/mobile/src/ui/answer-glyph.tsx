import { ChoiceMark } from "@quintal/ui/mobile";
import {
  BellOff,
  Calculator,
  HouseHeart,
  ShoppingBasket,
  StickyNote,
  Tally5,
  User,
  UserRoundSearch,
  Users,
} from "lucide-react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  just_me: withUniwind(User),
  household: withUniwind(HouseHeart),
  friends_or_team: withUniwind(Users),
  scattered: withUniwind(StickyNote),
  forgetting: withUniwind(ShoppingBasket),
  losing_count: withUniwind(Tally5),
  costs_by_hand: withUniwind(Calculator),
  nagging_apps: withUniwind(BellOff),
  who_does_what: withUniwind(UserRoundSearch),
} as const;

export type AnswerGlyphName = keyof typeof glyphs;

export function isAnswerGlyph(name: string): name is AnswerGlyphName {
  return Object.hasOwn(glyphs, name);
}

export function AnswerGlyph({ name, picked }: { name: AnswerGlyphName; picked: boolean }) {
  return <ChoiceMark glyph={glyphs[name]} picked={picked} />;
}
