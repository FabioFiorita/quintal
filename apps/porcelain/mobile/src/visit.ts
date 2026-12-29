const isFromTheDoor = ({ status, headers }: Response) =>
  status < 500 || (headers.get("content-type")?.startsWith("application/json") ?? false);

export function throughTheDoor({
  address,
  fetch,
  askToOpen,
}: {
  address: string;
  fetch: typeof globalThis.fetch;
  askToOpen: () => Promise<string>;
}): typeof globalThis.fetch {
  let visit: Promise<string> | undefined;

  async function send(to: RequestInfo | URL, init: RequestInit, cookie?: string) {
    const headers = new Headers(init.headers);
    headers.set("origin", address);
    if (cookie !== undefined) headers.set("cookie", cookie);
    const answered = await fetch(to, { ...init, headers, credentials: "omit" });
    if (!isFromTheDoor(answered)) throw new TypeError("The computer isn't answering.");
    return answered;
  }

  async function enter() {
    const code = new URL(await askToOpen()).hash.slice("#code=".length);
    const answered = await send(`${address}/api/visit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const [cookie] = answered.headers.get("set-cookie")?.split(";") ?? [];
    if (!answered.ok || !cookie) throw new TypeError("The computer didn't open.");
    return cookie;
  }

  function currentVisit() {
    const entering = (visit ??= enter());
    entering.catch(() => {
      if (visit === entering) visit = undefined;
    });
    return entering;
  }

  return async (to, init = {}) => {
    const used = currentVisit();
    const answered = await send(to, init, await used);
    if (answered.status !== 401) return answered;
    if (visit === used) visit = undefined;
    const renewed = await send(to, init, await currentVisit());
    if (renewed.status === 401) throw new TypeError("The computer didn't open.");
    return renewed;
  };
}
