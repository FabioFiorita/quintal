export interface SystemPath {
  readonly path: string;
  readonly initial: boolean;
}

const trailingSlashes = /\/+$/;

export function keepPlaceOnAppLink(appLink: string) {
  const bare = appLink.replace(trailingSlashes, "");
  return ({ path, initial }: SystemPath): string | null =>
    !initial && path.replace(trailingSlashes, "") === bare ? null : path;
}
