import { choiceMarks } from "@quintal/ui/web";
import {
  AgentIcon,
  CopyIcon,
  FileDiffIcon,
  ListChecksIcon,
  MessagesIcon,
  MonitorIcon,
  PhoneIcon,
  SearchCheckIcon,
  SendIcon,
  TerminalIcon,
  WindowTerminalIcon,
} from "./icons.ts";

export const GlyphMark = choiceMarks({
  agent: AgentIcon,
  copy: CopyIcon,
  diff: FileDiffIcon,
  checks: ListChecksIcon,
  messages: MessagesIcon,
  computer: MonitorIcon,
  proof: SearchCheckIcon,
  send: SendIcon,
  phone: PhoneIcon,
  terminalWindow: WindowTerminalIcon,
  terminal: TerminalIcon,
});
