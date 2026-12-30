import { OpenAPIHono } from "@hono/zod-openapi";
import { desktopOrigin } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { resetPasswordPage, resetPasswordRoute } from "@quintal/auth/server";
import { accountApp, apiDocument } from "@quintal/server";
import type { CloudEnv } from "./features/access/routes/shared.ts";
import { keepClipRoute } from "./features/clips/routes/keep-clip.ts";
import { playClipRoute } from "./features/clips/routes/play-clip.ts";
import { introduceSelfRoute } from "./features/computers/routes/introduce-self.ts";
import { listComputersRoute } from "./features/computers/routes/list-computers.ts";
import { openComputerRoute } from "./features/computers/routes/open-computer.ts";
import { readOwnAccountRoute } from "./features/computers/routes/read-own-account.ts";
import { removeComputerRoute } from "./features/computers/routes/remove-computer.ts";
import { unlinkSelfRoute } from "./features/computers/routes/unlink-self.ts";
import { approveLinkRoute } from "./features/links/routes/approve-link.ts";
import { collectLinkRoute } from "./features/links/routes/collect-link.ts";
import { readLinkRoute } from "./features/links/routes/read-link.ts";
import { startLinkRoute } from "./features/links/routes/start-link.ts";
import { computerFilesRoutes } from "./features/reviews/routes/computer-files.ts";
import { computerReviewsRoutes } from "./features/reviews/routes/computer-reviews.ts";
import { passOnRoutes } from "./features/reviews/routes/pass-on.ts";
import { readReviewsRoutes } from "./features/reviews/routes/read-reviews.ts";
import { showMediaRoutes } from "./features/reviews/routes/show-media.ts";
import { settingsRoutes } from "./features/settings/routes/choose-settings.ts";
import { checkVisitRoute } from "./features/visits/routes/check-visit.ts";
import { enterVisitRoute } from "./features/visits/routes/enter-visit.ts";
import { porcelain } from "./product.ts";

export function createApp() {
  const site = new OpenAPIHono<CloudEnv>().route(
    "/",
    resetPasswordRoute(resetPasswordPage(porcelain)),
  );
  return accountApp(site, { appVersion, origins: [desktopOrigin] })
    .route("/", startLinkRoute)
    .route("/", collectLinkRoute)
    .route("/", readLinkRoute)
    .route("/", approveLinkRoute)
    .route("/", listComputersRoute)
    .route("/", openComputerRoute)
    .route("/", removeComputerRoute)
    .route("/", readOwnAccountRoute)
    .route("/", introduceSelfRoute)
    .route("/", unlinkSelfRoute)
    .route("/", computerReviewsRoutes)
    .route("/", computerFilesRoutes)
    .route("/", readReviewsRoutes)
    .route("/", showMediaRoutes)
    .route("/", passOnRoutes)
    .route("/", settingsRoutes)
    .route("/", enterVisitRoute)
    .route("/", checkVisitRoute)
    .route("/", keepClipRoute)
    .route("/", playClipRoute);
}

export const openApiDocument = () => apiDocument(createApp(), "Porcelain API");
