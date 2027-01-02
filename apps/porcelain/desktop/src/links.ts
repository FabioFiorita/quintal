const topicLink = /^topics\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/([a-z]+))?\/?$/i;

export function linkedPath(link: string) {
  const [, topicId, view = "review"] = topicLink.exec(link) ?? [];
  return topicId && `/topics/${topicId.toLowerCase()}/${view}`;
}
