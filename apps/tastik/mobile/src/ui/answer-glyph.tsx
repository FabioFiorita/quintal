import { choiceMarks } from "@quintal/ui/mobile";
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

export const AnswerGlyph = choiceMarks({
  user: withUniwind(User),
  houseHeart: withUniwind(HouseHeart),
  users: withUniwind(Users),
  stickyNote: withUniwind(StickyNote),
  basket: withUniwind(ShoppingBasket),
  tally: withUniwind(Tally5),
  calculator: withUniwind(Calculator),
  bellOff: withUniwind(BellOff),
  userSearch: withUniwind(UserRoundSearch),
});
