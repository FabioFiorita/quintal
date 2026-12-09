import { basename } from "node:path";
import { text } from "node:stream/consumers";

/**
 * Agents run shell commands through a PreToolUse hook (.claude/settings.json) that calls this
 * file. It refuses commands that skip the repository's git hooks: the pre-push hook runs the
 * push checks (`tooling/checks/push-checks.ts`) and the commit-msg hook checks Conventional
 * Commits, and an agent that skips them pushes work no check has seen.
 */

type Command = string[];

const separators = new Set([";", "&", "|", "&&", "||", "\n", "(", ")", "`", "$("]);
const leadingWords = new Set([
  "!",
  "{",
  "}",
  "if",
  "then",
  "else",
  "elif",
  "do",
  "while",
  "until",
  "time",
  "command",
  "exec",
  "nohup",
  "builtin",
]);

interface Parsed {
  commands: Command[];
  scripts: string[];
}

function matchingParen(script: string, open: number) {
  let depth = 0;
  for (let index = open; index < script.length; index += 1) {
    const char = script[index];
    if (char === "\\") index += 1;
    else if (char === "(") depth += 1;
    else if (char === ")" && --depth === 0) return index;
  }
  return script.length;
}

function parse(script: string): Parsed {
  const commands: Command[] = [[]];
  const scripts: string[] = [];
  const heredocs: { delimiter: string; strip: boolean }[] = [];
  let word: string | undefined;
  let dropNextWord = false;

  const endWord = () => {
    if (word === undefined) return;
    if (dropNextWord) dropNextWord = false;
    else commands.at(-1)!.push(word);
    word = undefined;
  };
  const endCommand = () => {
    endWord();
    if (commands.at(-1)!.length) commands.push([]);
  };
  const append = (chars: string) => {
    word = (word ?? "") + chars;
  };

  for (let index = 0; index < script.length; index += 1) {
    const char = script[index]!;
    const next = script[index + 1];

    if (char === "\n" && heredocs.length) {
      endCommand();
      let lineStart = index + 1;
      for (const { delimiter, strip } of heredocs.splice(0)) {
        for (;;) {
          const lineEnd = script.indexOf("\n", lineStart);
          const line = script.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
          lineStart = lineEnd === -1 ? script.length : lineEnd + 1;
          if ((strip ? line.replace(/^\t+/, "") : line) === delimiter || lineEnd === -1) break;
        }
      }
      index = lineStart - 1;
      continue;
    }
    if (char === "\\") {
      if (next !== "\n") append(next ?? "");
      index += 1;
      continue;
    }
    if (char === "'") {
      const close = script.indexOf("'", index + 1);
      append(script.slice(index + 1, close === -1 ? undefined : close));
      index = close === -1 ? script.length : close;
      continue;
    }
    if (char === '"') {
      let index2 = index + 1;
      let quoted = "";
      while (index2 < script.length && script[index2] !== '"') {
        if (script[index2] === "\\") {
          quoted += script[index2 + 1] ?? "";
          index2 += 2;
        } else if (script.startsWith("$(", index2)) {
          const close = matchingParen(script, index2 + 1);
          scripts.push(script.slice(index2 + 2, close));
          index2 = close + 1;
        } else if (script[index2] === "`") {
          const close = script.indexOf("`", index2 + 1);
          scripts.push(script.slice(index2 + 1, close === -1 ? undefined : close));
          index2 = close === -1 ? script.length : close + 1;
        } else {
          quoted += script[index2];
          index2 += 1;
        }
      }
      append(quoted);
      index = index2;
      continue;
    }
    if (char === "#" && word === undefined) {
      const lineEnd = script.indexOf("\n", index);
      index = (lineEnd === -1 ? script.length : lineEnd) - 1;
      continue;
    }
    if (char === "<" && next === "<" && script[index + 2] !== "<") {
      endWord();
      const strip = script[index + 2] === "-";
      const rest = script.slice(index + (strip ? 3 : 2));
      const delimiter = /^\s*(?:'([^']*)'|"([^"]*)"|([^\s;&|<>()]+))/.exec(rest);
      if (delimiter) {
        heredocs.push({ delimiter: delimiter[1] ?? delimiter[2] ?? delimiter[3]!, strip });
        index += (strip ? 3 : 2) + delimiter[0].length - 1;
      }
      continue;
    }
    if (char === ">" || char === "<" || (char === "&" && next === ">")) {
      if (word !== undefined && /^\d+$/.test(word)) word = undefined;
      endWord();
      let length = 1;
      while (/[>&|<]/.test(script[index + length] ?? "")) length += 1;
      const target = script.slice(index + length);
      const descriptor = /^\d+|^-/.exec(target)?.[0];
      index += length - 1 + (descriptor?.length ?? 0);
      dropNextWord = !descriptor;
      continue;
    }
    const operator = ["&&", "||", "$("].find((candidate) => script.startsWith(candidate, index));
    if (operator || separators.has(char)) {
      endCommand();
      index += (operator?.length ?? 1) - 1;
      continue;
    }
    if (/\s/.test(char)) {
      endWord();
      continue;
    }
    append(char);
  }
  endCommand();
  return { commands: commands.filter((command) => command.length), scripts };
}

const assignment = /^[A-Za-z_][A-Za-z0-9_]*=/;

function skipsLefthook(word: string) {
  return /^LEFTHOOK=(?:0|false)$/i.test(word);
}

function isNoVerify(word: string) {
  return word.length >= "--no-v".length && "--no-verify".startsWith(word);
}

function commitShortFlagsSkipHooks(word: string) {
  if (!/^-[^-]/.test(word)) return false;
  for (const flag of word.slice(1)) {
    if (flag === "n") return true;
    if ("mFcCtSu".includes(flag)) return false;
  }
  return false;
}

const gitOptionsWithValue = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--exec-path",
  "--config-env",
]);

function gitBypass(args: string[]): string | undefined {
  let index = 0;
  while (index < args.length && args[index]!.startsWith("-")) {
    const option = args[index]!;
    const value = gitOptionsWithValue.has(option) ? args[index + 1] : undefined;
    const config = option === "-c" ? value : /^-c(.+)/.exec(option)?.[1];
    if (config && /^core\.hookspath\b/i.test(config)) return "points core.hooksPath elsewhere";
    if (option === "--config-env" && value && /^core\.hookspath\b/i.test(value)) {
      return "points core.hooksPath elsewhere";
    }
    index += value === undefined ? 1 : 2;
  }
  const [subcommand, ...rest] = args.slice(index);
  const options = rest.slice(0, rest.includes("--") ? rest.indexOf("--") : undefined);
  if (subcommand === "config" && options.some((word) => /^core\.hookspath$/i.test(word))) {
    return "changes core.hooksPath";
  }
  if (subcommand === "push" || subcommand === "commit" || subcommand === "merge") {
    if (options.some(isNoVerify)) return `runs git ${subcommand} --no-verify`;
  }
  if (subcommand === "commit") {
    for (let position = 0; position < options.length; position += 1) {
      const word = options[position]!;
      if (commitShortFlagsSkipHooks(word)) return "runs git commit -n, which is --no-verify";
      if (/^-[^-]*[mFcCt]$/.test(word)) position += 1;
    }
  }
  return undefined;
}

function commandBypass(command: Command): string | undefined {
  let index = 0;
  for (;;) {
    const word = command[index];
    if (word === undefined) return undefined;
    if (skipsLefthook(word)) return "sets LEFTHOOK=0";
    if (assignment.test(word) || leadingWords.has(word)) {
      index += 1;
    } else if (word === "env") {
      index += 1;
      while (command[index]?.startsWith("-")) index += 1;
    } else if (word === "export") {
      return command.slice(index + 1).some(skipsLefthook) ? "sets LEFTHOOK=0" : undefined;
    } else if (word === "nice") {
      index += command[index + 1] === "-n" ? 3 : 1;
    } else if (word === "sudo") {
      index += 1;
      while (command[index]?.startsWith("-")) index += 1;
    } else {
      break;
    }
  }
  const program = basename(command[index]!);
  const args = command.slice(index + 1);
  if (["sh", "bash", "zsh", "dash"].includes(program)) {
    const flag = args.findIndex((arg) => /^-[a-z]*c[a-z]*$/.test(arg));
    const script = flag === -1 ? undefined : args[flag + 1];
    return script === undefined ? undefined : hookBypass(script);
  }
  if (program === "eval") return hookBypass(args.join(" "));
  if (program === "xargs") return commandBypass(args.filter((arg) => !arg.startsWith("-")));
  return program === "git" ? gitBypass(args) : undefined;
}

/** Returns why the shell command skips the repository's git hooks, or undefined when it doesn't. */
export function hookBypass(script: string): string | undefined {
  const { commands, scripts } = parse(script);
  for (const command of commands) {
    const reason = commandBypass(command);
    if (reason) return reason;
  }
  for (const nested of scripts) {
    const reason = hookBypass(nested);
    if (reason) return reason;
  }
  return undefined;
}

export function refusal(reason: string) {
  return [
    `This command ${reason}, which skips the repository's git hooks.`,
    "The pre-push hook runs the lint, format and type checks, and the commit-msg hook checks the Conventional Commits title; work that skips them reaches GitHub unchecked.",
    "Run the command without skipping hooks. If a hook fails, fix what it reports; if it still fails after three attempts, stop and ask the owner.",
  ].join("\n");
}

if (import.meta.main) {
  const input = JSON.parse(await text(process.stdin)) as {
    tool_input?: { command?: unknown };
  };
  const command = input.tool_input?.command;
  const reason = typeof command === "string" ? hookBypass(command) : undefined;
  if (reason) {
    console.error(refusal(reason));
    process.exitCode = 2;
  }
}
