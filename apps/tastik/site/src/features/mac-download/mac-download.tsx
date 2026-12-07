"use client";

import { translator, type Locale } from "@tastik/i18n";
import { appPath } from "@tastik/i18n/site";
import { Button, buttonVariants } from "@quintal/ui/shadcn/button";
import { macReleases } from "../../integrations/startup.ts";
import { useLoaded } from "../../ui/hooks/use-loaded.ts";
import type { MacReleases } from "../../integrations/releases/releases.ts";
import type { MacDownload as Found } from "./release.ts";

export type MacDownloadState =
  | { status: "checking" }
  | { status: "found"; download: Found }
  | { status: "none" }
  | { status: "failed" };

export function MacDownloadView({
  locale,
  state,
  retry,
}: {
  locale: Locale;
  state: MacDownloadState;
  retry: () => void;
}) {
  const t = translator(locale);
  if (state.status === "checking") {
    return (
      <p role="status" className="mt-8 text-muted-foreground">
        {t("download.checking")}
      </p>
    );
  }
  if (state.status === "failed") {
    return (
      <div className="mt-8 grid justify-items-start gap-4">
        <p role="alert">{t("download.failed")}</p>
        <Button type="button" size="lg" variant="outline" onClick={retry}>
          {t("app.retry")}
        </Button>
      </div>
    );
  }
  if (state.status === "none") {
    return (
      <section className="mt-10" aria-labelledby="not-yet">
        <h2 id="not-yet" className="font-heading text-xl font-semibold">
          {t("download.notYet.title")}
        </h2>
        <p className="mt-3 text-muted-foreground">{t("download.notYet.lead")}</p>
        <a className={`${buttonVariants({ size: "lg" })} mt-6`} href={appPath}>
          {t("download.notYet.web")}
        </a>
      </section>
    );
  }
  return (
    <div className="mt-8 grid justify-items-start gap-3">
      <a className={buttonVariants({ size: "lg" })} href={state.download.url}>
        {t("download.button", { version: state.download.version })}
      </a>
      <p className="text-sm text-muted-foreground">{t("download.requirement")}</p>
      <p className="mt-3 text-muted-foreground">{t("download.install")}</p>
    </div>
  );
}

export function MacDownload({
  locale,
  releases = macReleases,
}: {
  locale: Locale;
  releases?: MacReleases;
}) {
  const { loaded, retry } = useLoaded(releases.newest);
  const state: MacDownloadState =
    loaded.status === "loading"
      ? { status: "checking" }
      : loaded.status === "failed"
        ? { status: "failed" }
        : loaded.value
          ? { status: "found", download: loaded.value }
          : { status: "none" };
  return <MacDownloadView locale={locale} state={state} retry={retry} />;
}
