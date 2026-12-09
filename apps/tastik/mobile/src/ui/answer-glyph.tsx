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
  user: withUniwind(User),
  houseHeart: withUniwind(HouseHeart),
  users: withUniwind(Users),
  stickyNote: withUniwind(StickyNote),
  basket: withUniwind(ShoppingBasket),
  tally: withUniwind(Tally5),
  calculator: withUniwind(Calculator),
  bellOff: withUniwind(BellOff),
  userSearch: withUniwind(UserRoundSearch),
} as const;

export type AnswerGlyphName = keyof typeof glyphs;

export function AnswerGlyph({ glyph, picked }: { glyph: AnswerGlyphName; picked: boolean }) {
  return <ChoiceMark glyph={glyphs[glyph]} picked={picked} />;
}
