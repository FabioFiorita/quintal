const entering = /^#code=[\w-]{43}$/;
const shown = "/api/shown/";

export function accountWindow({
  account,
  computer: kept,
  keep,
}: {
  account: string;
  computer: string | null;
  keep: (computer: string) => void;
}) {
  let computer = kept;

  const isOurs = (address: string) => {
    const origin = URL.parse(address)?.origin;
    return origin !== undefined && (origin === account || origin === computer);
  };

  return {
    isOurs,
    computers: `${account}/`,
    page: (path: string) => (computer ?? account) + (computer ? path : "/"),
    follow(from: string, to: string) {
      const next = URL.parse(to);
      if (URL.parse(from)?.origin !== account || next?.protocol !== "https:") return;
      if (next.origin === computer || !entering.test(next.hash)) return;
      computer = next.origin;
      keep(computer);
    },
    mayOpen(address: string, isMainFrame: boolean) {
      if (!isOurs(address)) return false;
      const { origin, pathname } = new URL(address);
      if (isMainFrame) return !pathname.startsWith("/api/");
      return origin === computer && pathname.startsWith(shown);
    },
  };
}
