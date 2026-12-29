const opening = /^(?:\[([^\]]{1,30})\]|([^:]{1,30}):)\s+(?=\S)/;

interface Titled {
  readonly title: string;
  readonly prNumber: number | null;
}

export function topicTitle({ title, prNumber }: Titled) {
  const repeated = ` (#${prNumber})`;
  return title.endsWith(repeated) ? title.slice(0, -repeated.length) : title;
}

export function distinctTitles(topics: readonly (Titled & { readonly id: string })[]) {
  const parts = topics.map((topic) => {
    const { id } = topic;
    const title = topicTitle(topic);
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
