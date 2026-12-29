import {
  computersQueryOptions,
  sessionQueryOptions,
  type PorcelainAccountClient,
} from "@porcelain/client/account";
import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { z } from "zod";
import { ComputersPage } from "./computers-page.tsx";
import { LinkPage } from "./link-page.tsx";
import { OpenPage } from "./open-page.tsx";
import { LostPage, ProblemPage } from "./problem-pages.tsx";
import { returnTo } from "./return-to.ts";
import { ForgotPasswordPage, SignInPage, SignUpPage } from "./sign-in-pages.tsx";

interface AccountContext {
  client: PorcelainAccountClient;
  queries: QueryClient;
}

const signInSearch = z.object({ next: returnTo, ended: z.boolean().optional().catch(undefined) });

const currentSession = async ({ client, queries }: AccountContext) =>
  queries.query({ ...sessionQueryOptions(client), staleTime: 0 });

const root = createRootRouteWithContext<AccountContext>()({
  errorComponent: ProblemPage,
  notFoundComponent: LostPage,
});

const signedOut = createRoute({
  getParentRoute: () => root,
  id: "signedOut",
  validateSearch: signInSearch,
  beforeLoad: async ({ context, search }) => {
    if (await currentSession(context)) throw redirect({ href: search.next ?? "/", replace: true });
  },
});

const signedIn = createRoute({
  getParentRoute: () => root,
  id: "signedIn",
  beforeLoad: async ({ context, location }) => {
    const session = await currentSession(context);
    if (!session) throw redirect({ to: "/sign-in", search: { next: location.href } });
    return { email: session.account.email };
  },
});

const home = createRoute({
  getParentRoute: () => signedIn,
  path: "/",
  beforeLoad: async ({ context }) => {
    const { client, queries } = context;
    const computers = await queries.query(computersQueryOptions(client));
    const [only] = computers;
    if (only && computers.length === 1) {
      throw redirect({ to: "/open/$computerId", params: { computerId: only.id }, replace: true });
    }
    throw redirect({ to: "/computers", replace: true });
  },
});

const routeTree = root.addChildren([
  signedOut.addChildren([
    createRoute({ getParentRoute: () => signedOut, path: "/sign-in", component: SignInPage }),
    createRoute({ getParentRoute: () => signedOut, path: "/sign-up", component: SignUpPage }),
    createRoute({
      getParentRoute: () => signedOut,
      path: "/forgot-password",
      component: ForgotPasswordPage,
    }),
  ]),
  signedIn.addChildren([
    home,
    createRoute({ getParentRoute: () => signedIn, path: "/computers", component: ComputersPage }),
    createRoute({ getParentRoute: () => signedIn, path: "/link/$code", component: LinkPage }),
    createRoute({ getParentRoute: () => signedIn, path: "/open/$computerId", component: OpenPage }),
  ]),
]);

export const router = createRouter({
  routeTree,
  context: { client: undefined as never, queries: undefined as never },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
