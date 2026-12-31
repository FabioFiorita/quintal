"use client";

import { macDownload } from "@quintal/landing/web/mac-download";
import { translator } from "@tastik/i18n";
import { appPath } from "@tastik/i18n/site";
import { macReleases } from "../../integrations/startup.ts";

export const MacDownload = macDownload({ translator, releases: macReleases, web: appPath });
