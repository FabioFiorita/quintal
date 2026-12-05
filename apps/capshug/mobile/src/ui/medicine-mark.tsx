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
import { Text, View } from "react-native";
import { withUniwind } from "uniwind";
import type { PackColor } from "./blister.tsx";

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

const tints = {
  red: { chip: "bg-medicine-red/15", glyph: "accent-medicine-red" },
  orange: { chip: "bg-medicine-orange/15", glyph: "accent-medicine-orange" },
  amber: { chip: "bg-medicine-amber/15", glyph: "accent-medicine-amber" },
  green: { chip: "bg-medicine-green/15", glyph: "accent-medicine-green" },
  teal: { chip: "bg-medicine-teal/15", glyph: "accent-medicine-teal" },
  sky: { chip: "bg-medicine-sky/15", glyph: "accent-medicine-sky" },
  blue: { chip: "bg-medicine-blue/15", glyph: "accent-medicine-blue" },
  violet: { chip: "bg-medicine-violet/15", glyph: "accent-medicine-violet" },
  pink: { chip: "bg-medicine-pink/15", glyph: "accent-medicine-pink" },
  stone: { chip: "bg-medicine-stone/15", glyph: "accent-medicine-stone" },
} as const satisfies Record<PackColor, { chip: string; glyph: string }>;

export type MarkForm = keyof typeof glyphs;

export function MedicineMark({ form, color }: { form: MarkForm; color: PackColor }) {
  const Glyph = glyphs[form];
  return (
    <View className={`size-10 items-center justify-center rounded-xl ${tints[color].chip}`}>
      <Glyph size={20} strokeWidth={2} colorClassName={tints[color].glyph} />
    </View>
  );
}

export function LateTag({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-running-low/15 px-2 py-0.5">
      <Text className="font-sans text-[13px] leading-[18px] font-semibold text-running-low">
        {label}
      </Text>
    </View>
  );
}
