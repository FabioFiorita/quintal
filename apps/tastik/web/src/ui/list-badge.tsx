import { cn } from "cn";
import {
  BookIcon,
  BriefcaseIcon,
  CarIcon,
  DumbbellIcon,
  GiftIcon,
  HeartIcon,
  HouseIcon,
  ListIcon,
  LuggageIcon,
  PawPrintIcon,
  PlaneIcon,
  ShoppingCartIcon,
  SproutIcon,
  StarIcon,
  UtensilsIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";

const glyphs = {
  list: ListIcon,
  cart: ShoppingCartIcon,
  luggage: LuggageIcon,
  house: HouseIcon,
  gift: GiftIcon,
  utensils: UtensilsIcon,
  book: BookIcon,
  briefcase: BriefcaseIcon,
  heart: HeartIcon,
  star: StarIcon,
  plane: PlaneIcon,
  wrench: WrenchIcon,
  dumbbell: DumbbellIcon,
  paw: PawPrintIcon,
  car: CarIcon,
  sprout: SproutIcon,
} satisfies Record<string, LucideIcon>;

const tones = {
  stone: "bg-list-stone/15 text-list-stone",
  red: "bg-list-red/15 text-list-red",
  orange: "bg-list-orange/15 text-list-orange",
  amber: "bg-list-amber/15 text-list-amber",
  green: "bg-list-green/15 text-list-green",
  teal: "bg-list-teal/15 text-list-teal",
  sky: "bg-list-sky/15 text-list-sky",
  blue: "bg-list-blue/15 text-list-blue",
  violet: "bg-list-violet/15 text-list-violet",
  pink: "bg-list-pink/15 text-list-pink",
};

const dots = {
  stone: "bg-list-stone",
  red: "bg-list-red",
  orange: "bg-list-orange",
  amber: "bg-list-amber",
  green: "bg-list-green",
  teal: "bg-list-teal",
  sky: "bg-list-sky",
  blue: "bg-list-blue",
  violet: "bg-list-violet",
  pink: "bg-list-pink",
} satisfies Record<keyof typeof tones, string>;

const glyphTones = {
  stone: "text-list-stone",
  red: "text-list-red",
  orange: "text-list-orange",
  amber: "text-list-amber",
  green: "text-list-green",
  teal: "text-list-teal",
  sky: "text-list-sky",
  blue: "text-list-blue",
  violet: "text-list-violet",
  pink: "text-list-pink",
} satisfies Record<keyof typeof tones, string>;

export type BadgeGlyph = keyof typeof glyphs;
export type BadgeTone = keyof typeof tones;

export function ListBadge({
  glyph,
  tone,
  className,
}: {
  glyph: BadgeGlyph;
  tone: BadgeTone;
  className?: string;
}) {
  const Glyph = glyphs[glyph];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl",
        tones[tone],
        className,
      )}
    >
      <Glyph className="size-5" />
    </span>
  );
}

export function ListGlyph({ glyph }: { glyph: BadgeGlyph }) {
  const Glyph = glyphs[glyph];
  return <Glyph aria-hidden="true" />;
}

export function ListMark({ glyph, tone }: { glyph: BadgeGlyph; tone: BadgeTone }) {
  const Glyph = glyphs[glyph];
  return <Glyph aria-hidden="true" className={glyphTones[tone]} />;
}

export function ToneDot({ tone }: { tone: BadgeTone }) {
  return <span aria-hidden="true" className={cn("size-4 rounded-full", dots[tone])} />;
}
