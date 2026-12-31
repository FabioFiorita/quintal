import { choiceMarks } from "@quintal/ui/web";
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
} from "lucide-react";

export const AnswerGlyph = choiceMarks({
  user: UserIcon,
  houseHeart: HouseHeartIcon,
  users: UsersIcon,
  stickyNote: StickyNoteIcon,
  basket: ShoppingBasketIcon,
  tally: Tally5Icon,
  calculator: CalculatorIcon,
  bellOff: BellOffIcon,
  userSearch: UserRoundSearchIcon,
});
