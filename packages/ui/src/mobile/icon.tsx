import {
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Award,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUser,
  Expand,
  Ellipsis,
  File,
  Flame,
  GripVertical,
  Image,
  Mail,
  Mic,
  Minus,
  MonitorSmartphone,
  PanelLeft,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Share,
  SkipForward,
  Sparkles,
  Square,
  Users,
  X,
} from "lucide-react-native";
import { Platform } from "react-native";
import { withUniwind } from "uniwind";

const icons = {
  account: withUniwind(CircleUser),
  award: withUniwind(Award),
  attachment: withUniwind(Paperclip),
  back: withUniwind(Platform.OS === "android" ? ArrowLeft : ChevronLeft),
  camera: withUniwind(Camera),
  check: withUniwind(Check),
  close: withUniwind(X),
  next: withUniwind(ChevronRight),
  details: withUniwind(Expand),
  down: withUniwind(ChevronDown),
  devices: withUniwind(MonitorSmartphone),
  file: withUniwind(File),
  image: withUniwind(Image),
  mail: withUniwind(Mail),
  more: withUniwind(Ellipsis),
  grip: withUniwind(GripVertical),
  mic: withUniwind(Mic),
  minus: withUniwind(Minus),
  plus: withUniwind(Plus),
  search: withUniwind(Search),
  share: withUniwind(Share),
  shared: withUniwind(Users),
  sidebar: withUniwind(PanelLeft),
  skip: withUniwind(SkipForward),
  smartAdd: withUniwind(Sparkles),
  sort: withUniwind(ArrowUpDown),
  stop: withUniwind(Square),
  streak: withUniwind(Flame),
  submit: withUniwind(ArrowUp),
  sync: withUniwind(RefreshCw),
} as const;

export type IconName = keyof typeof icons;

const tones = {
  text: "accent-foreground",
  quiet: "accent-muted-foreground",
  brand: "accent-selected",
  onTick: "accent-primary-foreground",
  onSelected: "accent-background",
  onAction: "accent-primary-foreground",
} as const;

export type IconTone = keyof typeof tones;

export function Icon({
  name,
  size = 20,
  tone = "text",
  bold = false,
}: {
  name: IconName;
  size?: number;
  tone?: IconTone;
  bold?: boolean;
}) {
  const Glyph = icons[name];
  return <Glyph size={size} strokeWidth={bold ? 3 : 2} colorClassName={tones[tone]} />;
}
