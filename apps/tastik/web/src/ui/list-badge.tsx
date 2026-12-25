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
  stone: "bg-mark-stone/15 text-mark-stone",
  red: "bg-mark-red/15 text-mark-red",
  orange: "bg-mark-orange/15 text-mark-orange",
  amber: "bg-mark-amber/15 text-mark-amber",
  green: "bg-mark-green/15 text-mark-green",
  teal: "bg-mark-teal/15 text-mark-teal",
  sky: "bg-mark-sky/15 text-mark-sky",
  blue: "bg-mark-blue/15 text-mark-blue",
  violet: "bg-mark-violet/15 text-mark-violet",
  pink: "bg-mark-pink/15 text-mark-pink",
};

const dots = {
  stone: "bg-mark-stone",
  red: "bg-mark-red",
  orange: "bg-mark-orange",
  amber: "bg-mark-amber",
  green: "bg-mark-green",
  teal: "bg-mark-teal",
  sky: "bg-mark-sky",
  blue: "bg-mark-blue",
  violet: "bg-mark-violet",
  pink: "bg-mark-pink",
} satisfies Record<keyof typeof tones, string>;

const glyphTones = {
  stone: "text-mark-stone",
  red: "text-mark-red",
  orange: "text-mark-orange",
  amber: "text-mark-amber",
  green: "text-mark-green",
  teal: "text-mark-teal",
  sky: "text-mark-sky",
  blue: "text-mark-blue",
  violet: "text-mark-violet",
  pink: "text-mark-pink",
} satisfies Record<keyof typeof tones, string>;

type BadgeGlyph = keyof typeof glyphs;
type BadgeTone = keyof typeof tones;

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
