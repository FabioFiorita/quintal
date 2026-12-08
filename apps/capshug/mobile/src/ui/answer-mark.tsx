import {
  AlarmClock,
  Bell,
  CalendarDays,
  CalendarRange,
  Clock,
  Hand,
  HandHeart,
  MessageCircleQuestion,
  PackageOpen,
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
  reminder: withUniwind(Bell),
} as const;

export type AnswerGlyph = keyof typeof glyphs;

export function isAnswerGlyph(name: string): name is AnswerGlyph {
  return Object.hasOwn(glyphs, name);
}

export function AnswerMark({ name, picked }: { name: AnswerGlyph; picked: boolean }) {
  const Glyph = glyphs[name];
  return (
    <View
      className={`size-12 items-center justify-center rounded-full ${picked ? "bg-selected/20" : "bg-muted"}`}
    >
      <Glyph
        size={24}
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
