import { Mark, type MarkColor } from "@quintal/ui/mobile";
import {
  Bandage,
  Droplet,
  FlaskConical,
  Package,
  Pill,
  SprayCan,
  Syringe,
  Tablets,
  TubeLotion,
  Wind,
} from "lucide-react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  capsule: withUniwind(Pill),
  pill: withUniwind(Tablets),
  liquid: withUniwind(FlaskConical),
  injection: withUniwind(Syringe),
  inhaler: withUniwind(Wind),
  patch: withUniwind(Bandage),
  suppository: withUniwind(Pill),
  drops: withUniwind(Droplet),
  spray: withUniwind(SprayCan),
  cream: withUniwind(TubeLotion),
  powder: withUniwind(Package),
} as const;

export type MarkForm = keyof typeof glyphs;

export function MedicineMark({ form, color }: { form: MarkForm; color: MarkColor }) {
  return <Mark glyph={glyphs[form]} color={color} size="medium" />;
}
