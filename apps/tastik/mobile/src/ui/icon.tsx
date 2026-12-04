import {
  ArrowUpDown,
  Check,
  ChevronRight,
  CircleUser,
  Expand,
  Ellipsis,
  GripVertical,
  Minus,
  Plus,
  Search,
  X,
} from "lucide-react-native";
import { withUniwind } from "uniwind";

const icons = {
  account: withUniwind(CircleUser),
  check: withUniwind(Check),
  close: withUniwind(X),
  next: withUniwind(ChevronRight),
  details: withUniwind(Expand),
  more: withUniwind(Ellipsis),
  grip: withUniwind(GripVertical),
  minus: withUniwind(Minus),
  plus: withUniwind(Plus),
  search: withUniwind(Search),
  sort: withUniwind(ArrowUpDown),
} as const;

export type IconName = keyof typeof icons;

const tones = {
  text: "accent-foreground",
  quiet: "accent-muted-foreground",
  onTick: "accent-primary-foreground",
  onAction: "accent-primary-foreground",
} as const;

export function Icon({
  name,
  size = 20,
  tone = "text",
  bold = false,
}: {
  name: IconName;
  size?: number;
  tone?: keyof typeof tones;
  bold?: boolean;
}) {
  const Glyph = icons[name];
  return <Glyph size={size} strokeWidth={bold ? 3 : 2} colorClassName={tones[tone]} />;
}
