interface AssociationComponent {
  readonly "/"?: string;
  readonly exclude?: boolean;
}

interface Association {
  readonly applinks?: {
    readonly details: readonly {
      readonly appIDs: readonly string[];
      readonly components: readonly AssociationComponent[];
    }[];
  };
}

function pathPattern(pattern: string) {
  const source = pattern
    .replace(/[.+^${}()|[\]\\/]/g, "\\$&")
    .replaceAll("*", ".*")
    .replaceAll("?", ".");
  return new RegExp(`^${source}$`, "s");
}

function firstMatch(components: readonly AssociationComponent[], link: string) {
  const { pathname } = new URL(link, "https://example.com");
  return components.find((component) => pathPattern(component["/"] ?? "*").test(pathname));
}

export function appLinkPathsClaim(appLinkPaths: readonly string[], link: string) {
  return (
    firstMatch(
      appLinkPaths.map((path) => ({ "/": path })),
      link,
    ) !== undefined
  );
}

export function appsOpeningLink(association: unknown, link: string): string[] {
  const details = (association as Association).applinks?.details ?? [];
  return details.flatMap(({ appIDs, components }) => {
    const first = firstMatch(components, link);
    return first && !first.exclude ? [...appIDs] : [];
  });
}
