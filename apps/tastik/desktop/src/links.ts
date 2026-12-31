const listLink =
  /^tastik:\/\/lists\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

export function linkedPath(link: string) {
  const [, id] = listLink.exec(link) ?? [];
  return id && `/lists/${id.toLowerCase()}`;
}
