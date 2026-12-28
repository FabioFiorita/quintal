import { useState } from "react";
import { Button } from "./button.tsx";
import { CheckIcon, CopyIcon } from "./icons.ts";

export function CopyButton({ text, copy, copied }: { text: string; copy: string; copied: string }) {
  const [last, setLast] = useState<string>();
  const done = last === text;
  return (
    <Button
      compact
      onClick={async () => {
        if (await copyText(text)) setLast(text);
      }}
    >
      {done ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      {done ? copied : copy}
    </Button>
  );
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
