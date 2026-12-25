import { Mark, type MarkColor } from "@quintal/ui/mobile";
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

export type ListMarkIcon = keyof typeof glyphs;

export function ListMark({
  icon,
  color,
  size = "large",
}: {
  icon: ListMarkIcon;
  color: MarkColor;
  size?: "large" | "small";
}) {
  return <Mark glyph={glyphs[icon]} color={color} size={size} />;
}
