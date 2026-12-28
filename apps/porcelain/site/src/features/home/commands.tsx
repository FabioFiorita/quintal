import { CopyButton } from "@porcelain/web/copy-button";

export function Commands({
  title,
  text,
  copy,
  copied,
}: {
  title: string;
  text: string;
  copy: string;
  copied: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-edge bg-paper">
      <div className="flex min-h-11 items-center gap-3 border-b bg-sunk py-2 pr-2 pl-4 text-sm">
        <h3 className="flex-1 font-sans font-medium">{title}</h3>
        <CopyButton text={text} copy={copy} copied={copied} />
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-code">
        <code>{text}</code>
      </pre>
    </div>
  );
}
