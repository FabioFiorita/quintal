export function FolderPath({ path }: { path: string }) {
  const last = path.lastIndexOf("/");
  return (
    <span title={path} className="flex min-w-0 font-mono text-xs text-muted-foreground">
      <span className="truncate">{path.slice(0, last)}</span>
      <span className="max-w-full shrink-0 truncate">{path.slice(last)}</span>
    </span>
  );
}
