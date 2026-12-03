import {
  Book,
  Briefcase,
  Car,
  Dumbbell,
  Gift,
  Heart,
  House,
  List,
  Luggage,
  PawPrint,
  Plane,
  ShoppingCart,
  Sprout,
  Star,
  Utensils,
  Wrench,
} from "lucide-react-native";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  list: withUniwind(List),
  cart: withUniwind(ShoppingCart),
  luggage: withUniwind(Luggage),
  house: withUniwind(House),
  gift: withUniwind(Gift),
  utensils: withUniwind(Utensils),
  book: withUniwind(Book),
  briefcase: withUniwind(Briefcase),
  heart: withUniwind(Heart),
  star: withUniwind(Star),
  plane: withUniwind(Plane),
  wrench: withUniwind(Wrench),
  dumbbell: withUniwind(Dumbbell),
  paw: withUniwind(PawPrint),
  car: withUniwind(Car),
  sprout: withUniwind(Sprout),
} as const;

const tints = {
  stone: { chip: "bg-list-stone/15", glyph: "accent-list-stone", dot: "bg-list-stone" },
  red: { chip: "bg-list-red/15", glyph: "accent-list-red", dot: "bg-list-red" },
  orange: { chip: "bg-list-orange/15", glyph: "accent-list-orange", dot: "bg-list-orange" },
  amber: { chip: "bg-list-amber/15", glyph: "accent-list-amber", dot: "bg-list-amber" },
  green: { chip: "bg-list-green/15", glyph: "accent-list-green", dot: "bg-list-green" },
  teal: { chip: "bg-list-teal/15", glyph: "accent-list-teal", dot: "bg-list-teal" },
  sky: { chip: "bg-list-sky/15", glyph: "accent-list-sky", dot: "bg-list-sky" },
  blue: { chip: "bg-list-blue/15", glyph: "accent-list-blue", dot: "bg-list-blue" },
  violet: { chip: "bg-list-violet/15", glyph: "accent-list-violet", dot: "bg-list-violet" },
  pink: { chip: "bg-list-pink/15", glyph: "accent-list-pink", dot: "bg-list-pink" },
} as const;

export type ListMarkIcon = keyof typeof glyphs;
export type ListMarkColor = keyof typeof tints;

export function ListMark({
  icon,
  color,
  size = "regular",
}: {
  icon: ListMarkIcon;
  color: ListMarkColor;
  size?: "regular" | "small";
}) {
  const Glyph = glyphs[icon];
  const small = size === "small";
  return (
    <View
      className={`items-center justify-center rounded-xl ${small ? "size-9" : "size-11"} ${tints[color].chip}`}
    >
      <Glyph size={small ? 18 : 22} strokeWidth={2} colorClassName={tints[color].glyph} />
    </View>
  );
}

export function ColorDot({ color }: { color: ListMarkColor }) {
  return <View className={`size-7 rounded-full ${tints[color].dot}`} />;
}
