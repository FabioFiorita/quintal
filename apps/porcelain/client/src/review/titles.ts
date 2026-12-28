const opening = /^(?:\[([^\]]{1,30})\]|([^:]{1,30}):)\s+(?=\S)/;

export function distinctTitles(topics: readonly { readonly id: string; readonly title: string }[]) {
  const parts = topics.map(({ id, title }) => {
    const [start = "", inBrackets, beforeColon] = opening.exec(title) ?? [];
    return { id, title, start, shared: inBrackets ?? beforeColon ?? "" };
  });
  const uses = Map.groupBy(parts, ({ start }) => start);
  return new Map(
    parts.map(({ id, title, start, shared }) => {
      const repeats = start !== "" && (uses.get(start)?.length ?? 0) > 1;
      return [
        id,
        repeats ? { shared, own: title.slice(start.length) } : { shared: "", own: title },
      ];
    }),
  );
}
