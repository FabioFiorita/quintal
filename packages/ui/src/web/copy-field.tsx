import { Button } from "@quintal/ui/shadcn/button";
import { useState } from "react";

export function CopyField({ text, copy, copied }: { text: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);

  const copyText = () => {
    navigator.clipboard
      .writeText(text)
      .then(() => setDone(true))
      .catch(() => undefined);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 basis-56 rounded-md bg-muted px-3 py-2 font-mono text-sm break-all select-all">
        {text}
      </code>
      <Button variant="outline" type="button" onClick={copyText}>
        <span className="grid">
          <span aria-hidden={done} className={`col-start-1 row-start-1 ${done ? "invisible" : ""}`}>
            {copy}
          </span>
          <span
            aria-hidden={!done}
            className={`col-start-1 row-start-1 ${done ? "" : "invisible"}`}
          >
            {copied}
          </span>
        </span>
      </Button>
    </div>
  );
}
