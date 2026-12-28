export function PathName({ path }: { path: string }) {
  const cut = path.lastIndexOf("/") + 1;
  return (
    <span className="flex min-w-0" title={path}>
      {cut > 0 ? (
        <span className="truncate text-muted-foreground">{path.slice(0, cut)}</span>
      ) : null}
      <span className="max-w-full shrink-0 truncate">{path.slice(cut)}</span>
    </span>
  );
}
