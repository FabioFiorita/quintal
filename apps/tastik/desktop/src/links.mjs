const listLink =
  /^tastik:\/\/lists\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

/**
 * @param {string} link
 * @returns {string | undefined}
 */
export function linkedPath(link) {
  const id = listLink.exec(link)?.[1];
  return id === undefined ? undefined : `/lists/${id.toLowerCase()}`;
}

/**
 * @param {readonly string[]} argv
 * @returns {string | undefined}
 */
export function linkedPathIn(argv) {
  for (const argument of argv) {
    const path = linkedPath(argument);
    if (path !== undefined) return path;
  }
  return undefined;
}
