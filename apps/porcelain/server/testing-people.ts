import { claimedLinkSchema, linkStartedSchema, type CloudErrorCode } from "@porcelain/contracts";
import { expect } from "vitest";

export const password = "correct horse battery";

export type Call = (
  method: string,
  path: string,
  body?: unknown,
  from?: string,
) => Promise<Response>;

export function testPeople(
  origin: string,
  fetch: (address: string, init: RequestInit) => Promise<Response>,
) {
  const call = (headers: Record<string, string>): Call => {
    return async (method, path, body, from = origin) =>
      fetch(`${origin}/api${path}`, {
        method,
        headers: { "content-type": "application/json", origin: from, ...headers },
        body: body === undefined ? null : JSON.stringify(body),
      });
  };

  const enterAccount = (path: "sign-up" | "sign-in") => async (email: string) => {
    const answered = await call({})("POST", `/auth/${path}/email`, { email, password, name: "" });
    expect(answered.status).toBe(200);
    const cookie = answered.headers.getSetCookie().map((written) => written.split(";")[0]);
    return call({ cookie: cookie.join("; ") });
  };

  const withSecret = (secret: string) => call({ authorization: `Bearer ${secret}` });

  async function ask(name = "Workshop") {
    const started = await call({})("POST", "/links", { name });
    const { code, secret } = linkStartedSchema.parse(await started.json());
    return { code, collect: () => withSecret(secret)("POST", "/links/collect") };
  }

  async function collected(answered: Promise<Response>) {
    const link = claimedLinkSchema.parse(await (await answered).json());
    if (link.status !== "linked") throw new Error("The link is still waiting.");
    return link;
  }

  async function link(person: Call, name?: string) {
    const { code, collect } = await ask(name);
    expect((await person("POST", `/links/${code}/approve`)).status).toBe(204);
    const linked = await collected(collect());
    return { ...linked, computer: withSecret(linked.secret) };
  }

  async function expectRefusal(answered: Promise<Response>, status: number, error: CloudErrorCode) {
    const refused = await answered;
    expect(refused.status).toBe(status);
    expect(await refused.json()).toEqual({ error });
  }

  return {
    call,
    signUp: enterAccount("sign-up"),
    signIn: enterAccount("sign-in"),
    withSecret,
    ask,
    collected,
    link,
    expectRefusal,
  };
}
