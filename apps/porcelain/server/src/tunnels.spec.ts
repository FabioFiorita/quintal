import { expect, test } from "vitest";
import { cloudflareTunnels } from "./tunnels.ts";

function answering(answers: Record<string, unknown>) {
  const calls: string[] = [];
  const tunnels = cloudflareTunnels(
    { accountId: "account", zoneId: "zone", apiToken: "token" },
    async (input, init) => {
      const { url } = new Request(input);
      const key = `${init?.method} ${url.replace(/^.*\/v4\/(accounts|zones)\/\w+/, "")}`;
      calls.push(key);
      const result = answers[key];
      return result === undefined
        ? new Response("{}", { status: 404 })
        : Response.json({ result }, { status: result === "down" ? 500 : 200 });
    },
  );
  return { tunnels, calls };
}

test("a tunnel whose name can't be made isn't left behind", async () => {
  const { tunnels, calls } = answering({
    "POST /cfd_tunnel": { id: "one" },
    "POST /dns_records": "down",
    "DELETE /cfd_tunnel/one?cascade=true": {},
  });
  await expect(tunnels.open("computer", "host.example.com")).rejects.toMatchObject({
    code: "tunnel_failed",
  });
  expect(calls.at(-1)).toBe("DELETE /cfd_tunnel/one?cascade=true");
});

test("closing what is already gone is fine, and a failure isn't", async () => {
  const tunnel = { tunnelId: "one", dnsRecordId: "record" };
  await expect(answering({}).tunnels.close(tunnel)).resolves.toBeUndefined();
  const failing = answering({ "DELETE /dns_records/record": "down" });
  await expect(failing.tunnels.close(tunnel)).rejects.toMatchObject({ code: "tunnel_failed" });
});
