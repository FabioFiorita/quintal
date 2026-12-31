export interface WindowFacts {
  readonly titleBar: "inset" | "system";
  readonly version: string;
  readonly server: string;
}

const prefix = "--desktop-app=";

export const factsArgument = (facts: WindowFacts) =>
  `${prefix}${encodeURIComponent(JSON.stringify(facts))}`;

export function factsIn(argv: readonly string[]): WindowFacts {
  const written = argv.find((argument) => argument.startsWith(prefix)) ?? "";
  return JSON.parse(decodeURIComponent(written.slice(prefix.length))) as WindowFacts;
}
