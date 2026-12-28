import { useState } from "react";
import { Button, IconButton } from "./button.tsx";
import { CheckIcon, CopyIcon } from "./icons.ts";

export function CopyButton({ text, copy, copied }: { text: string; copy: string; copied: string }) {
  const [done, copyIt] = useCopy(text);
  return (
    <Button compact onClick={copyIt}>
      {done ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      {done ? copied : copy}
    </Button>
  );
}

export function CommandLine({
  text,
  copy,
  copied,
}: {
  text: string;
  copy: string;
  copied: string;
}) {
  const [done, copyIt] = useCopy(text);
  return (
    <div className="flex items-center gap-1 rounded-lg border bg-sunk py-1 pr-1 pl-3">
      <code className="flex-1 py-1.5 font-mono text-xs wrap-anywhere">
        <span aria-hidden="true" className="mr-2 text-muted-foreground select-none">
          $
        </span>
        {text}
      </code>
      <IconButton
        label={done ? copied : copy}
        onClick={copyIt}
        className={done ? "text-celadon-ink hover:text-celadon-ink" : ""}
      >
        {done ? <CheckIcon /> : <CopyIcon />}
      </IconButton>
    </div>
  );
}

function useCopy(text: string) {
  const [last, setLast] = useState<string>();
  const copyIt = async () => {
    if (await copyText(text)) setLast(text);
  };
  return [last === text, copyIt] as const;
}

function copyFromField(text: string) {
  const field = document.createElement("textarea");
  field.value = text;
  field.className = "fixed opacity-0";
  document.body.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  return copied;
}

async function copyText(text: string) {
  if (!window.isSecureContext) return copyFromField(text);
  await navigator.clipboard.writeText(text);
  return true;
}
