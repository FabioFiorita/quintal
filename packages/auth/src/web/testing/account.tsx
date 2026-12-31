import { useState } from "react";
import { page } from "vitest/browser";
import { accountHooks } from "../../client/account-hooks.ts";
import type { SandboxPerson } from "../../sandbox/client.ts";
import { exampleSandbox, type PrepareExample } from "../../testing/example-sandbox.ts";
import type { AccountSection } from "../account-app.ts";
import { webAccount } from "../web-account.tsx";
import { useTestRoot } from "./root.tsx";

interface ShowOptions extends SandboxPerson {
  before?: PrepareExample;
  section?: AccountSection<never>;
  inWindow?: boolean;
  social?: boolean;
}

export function useWebAccountTest(width: number) {
  const render = useTestRoot();

  async function showAccount({
    before,
    section: first = "profile",
    inWindow = false,
    social = false,
    ...person
  }: ShowOptions = {}) {
    await page.viewport(width, 800);
    const account = await exampleSandbox({ ...person, host: location.origin });
    const { client } = account;
    await before?.(client, account);
    const opened: string[] = [];
    const hooks = accountHooks(() => client, "example");
    const { AccountDialog, AccountOnPage } = webAccount<never>({
      account: hooks,
      useLeave: () => () => undefined,
      useAccountApp: () => ({
        links: { support: "mailto:help@example.com" },
        sections: [],
        nameDetail: "Friends see this name.",
        addSocial: social
          ? {
              open: (url) => void opened.push(url),
              returnTo: "/account",
              returnOnFailure: (provider) => `/account?adding=${provider}`,
            }
          : undefined,
      }),
    });

    function Example() {
      const session = hooks.useSession();
      const [section, onSectionChange] = useState<AccountSection<never>>(first);
      if (session.data === null) return <p>Signed out</p>;
      if (!session.data) return null;
      const chosen = { section, onSectionChange };
      if (inWindow) return <AccountDialog open onOpenChange={() => undefined} {...chosen} />;
      return <AccountOnPage {...chosen} />;
    }
    render(<Example />, "en");
    return { account, client, opened };
  }

  return { showAccount };
}
