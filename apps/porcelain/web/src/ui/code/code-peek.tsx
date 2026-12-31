import type { Token } from "@porcelain/contracts/rules";
import { cn } from "cn";
import { LineText } from "./line.tsx";

const cites = { amber: "bg-amber-mark", celadon: "bg-celadon-mark" } as const;

export function CodePeek({
  code,
  tokens,
  cited,
}: {
  code: string;
  tokens: readonly (readonly Token[])[] | null;
  cited?: keyof typeof cites;
}) {
  return (
    <code
      aria-hidden="true"
      className={cn(
        "block w-full overflow-hidden rounded-md border bg-sunk px-3 py-2 font-mono text-xs leading-5 whitespace-pre",
        !cited && "[mask-image:linear-gradient(to_right,black_85%,transparent)]",
      )}
    >
      {code.split("\n").map((text, index) => (
        <span key={index} className={cn("-mx-3 block min-h-5 px-3", cited && cites[cited])}>
          <LineText text={text} tokens={tokens?.[index]} />
        </span>
      ))}
    </code>
  );
}
