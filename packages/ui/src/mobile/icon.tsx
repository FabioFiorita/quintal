import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Award,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleUser,
  Ellipsis,
  Expand,
  File,
  Flame,
  GitBranch,
  GripVertical,
  Image,
  ListFilter,
  Mail,
  MessageSquare,
  Mic,
  Minus,
  MonitorSmartphone,
  PanelLeft,
  Paperclip,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Square,
  Timer,
  Unplug,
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
  archive: withUniwind(Archive),
  bringBack: withUniwind(ArchiveRestore),
  alert: withUniwind(CircleAlert),
  book: withUniwind(BookOpen),
  branch: withUniwind(GitBranch),
  checked: withUniwind(CircleCheck),
  comment: withUniwind(MessageSquare),
  edit: withUniwind(Pencil),
  filter: withUniwind(ListFilter),
  pause: withUniwind(Pause),
  play: withUniwind(Play),
  previous: withUniwind(ChevronLeft),
  settings: withUniwind(Settings),
  shield: withUniwind(ShieldCheck),
  timer: withUniwind(Timer),
  unchecked: withUniwind(CircleDashed),
  unplug: withUniwind(Unplug),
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
  color = tones[tone],
  bold = false,
}: {
  name: IconName;
  size?: number;
  tone?: IconTone;
  color?: string;
  bold?: boolean;
}) {
  const Glyph = icons[name];
  return <Glyph size={size} strokeWidth={bold ? 3 : 2} colorClassName={color} />;
}
