interface Titled {
  readonly title: string;
  readonly prNumber: number | null;
}

export function topicTitle({ title, prNumber }: Titled) {
  const repeated = ` (#${prNumber})`;
  return title.endsWith(repeated) ? title.slice(0, -repeated.length) : title;
}
