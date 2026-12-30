import type { Token } from "@porcelain/contracts/rules";
import { LineText } from "./line.tsx";

export function CodePeek({
  code,
  tokens,
}: {
  code: string;
  tokens: readonly (readonly Token[])[] | null;
}) {
  return (
    <code
      aria-hidden="true"
      className="block w-full overflow-hidden rounded-md border bg-sunk px-3 py-2 font-mono text-xs leading-5 whitespace-pre [mask-image:linear-gradient(to_right,black_85%,transparent)]"
    >
      {code.split("\n").map((text, index) => (
        <span key={index} className="block min-h-5">
          <LineText text={text} tokens={tokens?.[index]} />
        </span>
      ))}
    </code>
  );
}
