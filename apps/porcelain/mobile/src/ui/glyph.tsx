import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Copy,
  Eye,
  File,
  FolderTree,
  GitBranch,
  GitPullRequest,
  Image,
  ListFilter,
  MessageSquare,
  PanelLeft,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  ScanLine,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Timer,
  Unplug,
  X,
} from "lucide-react-native";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  archive: withUniwind(Archive),
  bringBack: withUniwind(ArchiveRestore),
  alert: withUniwind(CircleAlert),
  book: withUniwind(BookOpen),
  branch: withUniwind(GitBranch),
  check: withUniwind(Check),
  claims: withUniwind(CircleCheck),
  close: withUniwind(X),
  comment: withUniwind(MessageSquare),
  copy: withUniwind(Copy),
  edit: withUniwind(Pencil),
  eye: withUniwind(Eye),
  down: withUniwind(ChevronDown),
  file: withUniwind(File),
  filter: withUniwind(ListFilter),
  next: withUniwind(ChevronRight),
  organize: withUniwind(FolderTree),
  pause: withUniwind(Pause),
  picture: withUniwind(Image),
  play: withUniwind(Play),
  previous: withUniwind(ChevronLeft),
  pullRequest: withUniwind(GitPullRequest),
  recheck: withUniwind(RefreshCw),
  scan: withUniwind(ScanLine),
  search: withUniwind(Search),
  send: withUniwind(Send),
  settings: withUniwind(Settings),
  sidebar: withUniwind(PanelLeft),
  shield: withUniwind(ShieldCheck),
  timer: withUniwind(Timer),
  unchecked: withUniwind(CircleDashed),
  unplug: withUniwind(Unplug),
} as const;

export type GlyphName = keyof typeof glyphs;

const tones = {
  text: "accent-foreground",
  quiet: "accent-muted-foreground",
  celadon: "accent-celadon-ink",
  amber: "accent-amber-ink",
  paper: "accent-paper",
} as const;

export function Glyph({
  name,
  size = 16,
  tone = "text",
  boxed = false,
}: {
  name: GlyphName;
  size?: number;
  tone?: keyof typeof tones;
  boxed?: boolean;
}) {
  const Drawing = glyphs[name];
  const drawing = <Drawing size={size} strokeWidth={2} colorClassName={tones[tone]} />;
  if (!boxed) return drawing;
  return <View className="size-14 items-center justify-center rounded-lg bg-pick">{drawing}</View>;
}
