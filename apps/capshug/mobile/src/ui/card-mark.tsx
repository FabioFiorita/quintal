import {
  AlarmClock,
  Bell,
  CalendarDays,
  CalendarRange,
  Camera,
  Clock,
  Hand,
  HandHeart,
  MessageCircleQuestion,
  MessageSquareText,
  PackageOpen,
  PenLine,
  Shuffle,
  User,
} from "lucide-react-native";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  forgetting: withUniwind(AlarmClock),
  unsure: withUniwind(MessageCircleQuestion),
  stock: withUniwind(PackageOpen),
  times: withUniwind(Shuffle),
  caring: withUniwind(HandHeart),
  me: withUniwind(User),
  someone: withUniwind(HandHeart),
  every_day: withUniwind(CalendarDays),
  some_weekdays: withUniwind(CalendarRange),
  every_few_hours: withUniwind(Clock),
  when_needed: withUniwind(Hand),
  photo: withUniwind(Camera),
  describe: withUniwind(MessageSquareText),
  byHand: withUniwind(PenLine),
  reminder: withUniwind(Bell),
} as const;

export type CardGlyph = keyof typeof glyphs;

export function isCardGlyph(name: string): name is CardGlyph {
  return Object.hasOwn(glyphs, name);
}

export function CardMark({ name, picked }: { name: CardGlyph; picked: boolean }) {
  const Glyph = glyphs[name];
  return (
    <View
      className={`size-11 items-center justify-center rounded-full ${picked ? "bg-selected/15" : "bg-muted"}`}
    >
      <Glyph
        size={22}
        strokeWidth={2}
        colorClassName={picked ? "accent-selected" : "accent-muted-foreground"}
      />
    </View>
  );
}

export function ReminderGlyph() {
  const Glyph = glyphs.reminder;
  return <Glyph size={18} strokeWidth={2} colorClassName="accent-selected" />;
}
