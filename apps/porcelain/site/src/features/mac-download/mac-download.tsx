"use client";

import { translator } from "@porcelain/i18n";
import { macDownload } from "@quintal/landing/web/mac-download";
import { macReleases } from "../../integrations/startup.ts";

export const MacDownload = macDownload({ translator, releases: macReleases });
