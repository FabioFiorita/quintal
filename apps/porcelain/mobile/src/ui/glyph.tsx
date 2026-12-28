import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  File,
  Folder,
  GitBranch,
  GitPullRequest,
  ListFilter,
  Lock,
  Pause,
  Play,
  RefreshCw,
  ScanLine,
  Send,
  Settings,
  Timer,
  Unplug,
} from "lucide-react-native";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  alert: withUniwind(CircleAlert),
  book: withUniwind(BookOpen),
  branch: withUniwind(GitBranch),
  check: withUniwind(Check),
  cloud: withUniwind(Cloud),
  copy: withUniwind(Copy),
  eye: withUniwind(Eye),
  eyeOff: withUniwind(EyeOff),
  down: withUniwind(ChevronDown),
  file: withUniwind(File),
  filter: withUniwind(ListFilter),
  folder: withUniwind(Folder),
  lock: withUniwind(Lock),
  next: withUniwind(ChevronRight),
  pause: withUniwind(Pause),
  play: withUniwind(Play),
  previous: withUniwind(ChevronLeft),
  pullRequest: withUniwind(GitPullRequest),
  recheck: withUniwind(RefreshCw),
  scan: withUniwind(ScanLine),
  send: withUniwind(Send),
  settings: withUniwind(Settings),
  timer: withUniwind(Timer),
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
