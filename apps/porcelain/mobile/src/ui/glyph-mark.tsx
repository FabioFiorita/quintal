import { choiceMarks } from "@quintal/ui/mobile";
import {
  Bot,
  Copy,
  FileDiff,
  ListChecks,
  MessagesSquare,
  Monitor,
  SearchCheck,
  Send,
  Smartphone,
  SquareTerminal,
  Terminal,
} from "lucide-react-native";
import { withUniwind } from "uniwind";

export const GlyphMark = choiceMarks({
  agent: withUniwind(Bot),
  copy: withUniwind(Copy),
  diff: withUniwind(FileDiff),
  checks: withUniwind(ListChecks),
  messages: withUniwind(MessagesSquare),
  computer: withUniwind(Monitor),
  proof: withUniwind(SearchCheck),
  send: withUniwind(Send),
  phone: withUniwind(Smartphone),
  terminalWindow: withUniwind(SquareTerminal),
  terminal: withUniwind(Terminal),
});
