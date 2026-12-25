import { describe, expect, test } from "vitest";
import { resetPasswordPage } from "./reset-password.ts";
import { exampleResetPasswordWording, testOrigin } from "./testing.ts";

const page = resetPasswordPage({
  translate: (locale, key) => exampleResetPasswordWording[locale][key],
  brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
  appLink: "example://",
});

async function open(query: string, headers: Record<string, string> = {}) {
  const response = page(new Request(`${testOrigin}/reset-password${query}`, { headers }));
  return { response, html: await response.text() };
}

function visibleState(html: string) {
  return [...html.matchAll(/data-state="(\w+)"( hidden| role="status" hidden)?>/g)]
    .filter(([, , hidden]) => hidden === undefined)
    .map(([, state]) => state);
}

describe("the reset password page", () => {
  test("asks for a new password", async () => {
    const { response, html } = await open("?token=abc&lang=en");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(html).toContain('<html lang="en"');
    expect(html).toContain("<title>Set a new password · Example</title>");
    expect(html).toContain('<label for="password">New password</label>');
    expect(html).toContain('<button type="submit">Save</button>');
    expect(html).toContain('minlength="8" maxlength="128"');
    expect(visibleState(html)).toEqual(["choose"]);
  });

  test.each(["", "?error=INVALID_TOKEN", "?token=abc&error=INVALID_TOKEN"])(
    "a link without a usable token says it expired: %s",
    async (query) => {
      const { response, html } = await open(query);
      expect(visibleState(html)).toEqual(["expired"]);
      expect(html).not.toContain("<form");
      expect(html).not.toContain("<script");
      expect(response.headers.get("content-security-policy")).not.toContain("script-src");
      expect(html).toContain("<title>This link has expired · Example</title>");
      expect(html).toContain("<p>Go back to Example and request a new one.</p>");
    },
  );

  test("runs only its own script and sends the form nowhere without it", async () => {
    const { response, html } = await open("?token=abc");
    const policy = response.headers.get("content-security-policy") ?? "";
    const nonce = /script-src 'nonce-([\w-]+)'/.exec(policy)?.[1];
    expect(nonce).toBeDefined();
    expect(html).toContain(`<script nonce="${nonce}">`);
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("form-action 'none'");
    expect(html.match(/<script/g)).toHaveLength(1);
    const again = await open("?token=abc");
    expect(again.response.headers.get("content-security-policy")).not.toBe(policy);
  });

  test("never writes what the link carries into the page", async () => {
    const { html } = await open(
      '?token="><script>alert(1)</script>&lang="><b>x</b>&error=<img src=x>',
    );
    expect(html).toContain('<html lang="en"');
    expect(html).not.toContain("alert(1)");
    expect(html).not.toContain("<b>x</b>");
    expect(html).not.toContain("<img");
    expect(visibleState(html)).toEqual(["expired"]);
  });
});
