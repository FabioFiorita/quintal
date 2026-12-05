import {
  ArrowUpDown,
  Camera,
  Check,
  ChevronRight,
  CircleUser,
  Expand,
  Ellipsis,
  File,
  GripVertical,
  Image,
  Mic,
  Minus,
  Paperclip,
  Plus,
  Search,
  Share,
  Sparkles,
  Square,
  X,
} from "lucide-react-native";
import { withUniwind } from "uniwind";

const icons = {
  account: withUniwind(CircleUser),
  attachment: withUniwind(Paperclip),
  camera: withUniwind(Camera),
  check: withUniwind(Check),
  close: withUniwind(X),
  next: withUniwind(ChevronRight),
  details: withUniwind(Expand),
  file: withUniwind(File),
  image: withUniwind(Image),
  more: withUniwind(Ellipsis),
  grip: withUniwind(GripVertical),
  mic: withUniwind(Mic),
  minus: withUniwind(Minus),
  plus: withUniwind(Plus),
  search: withUniwind(Search),
  share: withUniwind(Share),
  smartAdd: withUniwind(Sparkles),
  sort: withUniwind(ArrowUpDown),
  stop: withUniwind(Square),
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
