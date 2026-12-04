import { describe, expect, test } from "vitest";
import { signedInAccount, type AccountRefusal } from "./accounts.ts";

class Refused extends Error {
  readonly code: AccountRefusal;

  constructor(code: AccountRefusal) {
    super(code);
    this.code = code;
  }
}

const refuse = (code: AccountRefusal) => new Refused(code);

function dependencies({ signedIn = "ana", changesLeft = true } = {}) {
  const counted: string[] = [];
  return {
    counted,
    accountId: async () => (signedIn ? signedIn : null),
    allowChange: async (accountId: string) => {
      counted.push(accountId);
      return changesLeft;
    },
  };
}

const request = (method: string) => new Request("http://server.test/api/things", { method });

describe("signedInAccount", () => {
  test("answers the signed-in account and counts only changes against the limit", async () => {
    const env = dependencies();
    expect(await signedInAccount(env, request("GET"), refuse)).toBe("ana");
    expect(env.counted).toEqual([]);
    expect(await signedInAccount(env, request("POST"), refuse)).toBe("ana");
    expect(env.counted).toEqual(["ana"]);
  });

  test("refuses a request without an account before counting it", async () => {
    const env = dependencies({ signedIn: "" });
    await expect(signedInAccount(env, request("POST"), refuse)).rejects.toMatchObject({
      code: "not_signed_in",
    });
    expect(env.counted).toEqual([]);
  });

  test("refuses a change past the limit but still lets the account read", async () => {
    const env = dependencies({ changesLeft: false });
    await expect(signedInAccount(env, request("PATCH"), refuse)).rejects.toMatchObject({
      code: "too_many_changes",
    });
    expect(await signedInAccount(env, request("GET"), refuse)).toBe("ana");
  });
});
