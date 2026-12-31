import { productErrors } from "@quintal/api/client";
import { QueryClient } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { followRouter, routerDefaults } from "./router.ts";

const sessionKey = ["example", "session"];
const { ApiError } = productErrors("Example");
const refuse = () => Promise.reject(new ApiError(401, { error: "not_signed_in" }));

async function openNotes() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(sessionKey, { account: "ada" });
  const top = createRootRoute();
  const route = (path: string, screen: string, words: string) =>
    createRoute({
      getParentRoute: () => top,
      path,
      component: () => words,
      staticData: { screen },
    });
  const router = createRouter({
    ...routerDefaults,
    routeTree: top.addChildren([
      route("/", "notes", "Your notes"),
      route("/sign-in", "sign_in", "Sign in"),
    ]),
    history: createMemoryHistory({ initialEntries: ["/?sort=name"] }),
  });
  const onFailure = vi.fn<(error: unknown) => void>();
  followRouter({
    router,
    screens: ["notes", "sign_in"],
    locale: () => "en",
    analytics: { record: () => {} },
    reporting: { report: () => {} },
    queryClient,
    sessionKey,
    onFailure,
  });
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  onTestFinished(() => root.unmount());
  root.render(<RouterProvider router={router as never} />);
  await expect.element(page.getByText("Your notes")).toBeVisible();
  return { router, queryClient, onFailure };
}

test.each([
  ["a refused read", { queryKey: ["notes"], queryFn: refuse }],
  ["a look at the session", { queryKey: sessionKey, queryFn: () => null }],
])("asks to sign in again when %s finds the session over", async (_what, query) => {
  const { router, queryClient } = await openNotes();
  await queryClient.query<unknown>({ ...query, staleTime: 0 }).catch(() => undefined);

  await expect.element(page.getByText("Sign in")).toBeVisible();
  expect(router.state.location.search).toEqual({ next: "/?sort=name", ended: true });
});

test("stays put after someone signs out, and hands other failures on", async () => {
  const { router, queryClient, onFailure } = await openNotes();
  queryClient.setQueryData(sessionKey, null);
  const refused = new ApiError(402, { error: "subscription_required" });
  const mutationFn = () => Promise.reject(refused);
  const change = queryClient.getMutationCache().build(queryClient, { mutationFn });
  await change.execute(undefined).catch(() => undefined);

  expect(onFailure).toHaveBeenCalledWith(refused);
  expect(router.state.location.href).toBe("/?sort=name");
});
