import type { Locale } from "@quintal/i18n/locales";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Button } from "@quintal/ui/web";
import type { SiteWordingKey } from "../../locales/index.ts";
import { useLoaded } from "../../ui/hooks/use-loaded.ts";
import type { MacDownload as Found, MacReleases } from "./releases.ts";

type Translate = (
  key: Extract<SiteWordingKey, `download.${string}`> | "app.retry",
  values: { version: string },
) => string;

interface MacDownloadPage {
  readonly translator: (locale: Locale) => Translate;
  readonly releases: MacReleases;
  readonly web?: string;
}

type MacDownloadState =
  | { status: "checking" }
  | { status: "found"; download: Found }
  | { status: "none" }
  | { status: "failed" };

export function macDownload({ translator, releases, web }: MacDownloadPage) {
  return function MacDownload({ locale }: { locale: Locale }) {
    const { loaded, retry } = useLoaded(releases.newest);
    const state: MacDownloadState =
      loaded.status === "loading"
        ? { status: "checking" }
        : loaded.status === "failed"
          ? { status: "failed" }
          : loaded.value
            ? { status: "found", download: loaded.value }
            : { status: "none" };
    return <MacDownloadView translate={translator(locale)} state={state} retry={retry} web={web} />;
  };
}

function MacDownloadView({
  translate,
  state,
  retry,
  web,
}: {
  translate: Translate;
  state: MacDownloadState;
  retry: () => void;
  web: string | undefined;
}) {
  const t = (key: Parameters<Translate>[0], version = "") => translate(key, { version });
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
        {web === undefined ? null : (
          <>
            <p className="mt-3 text-muted-foreground">{t("download.notYet.lead")}</p>
            <a className={`${buttonVariants({ size: "lg" })} mt-6`} href={web}>
              {t("download.notYet.web")}
            </a>
          </>
        )}
      </section>
    );
  }
  return (
    <div className="mt-8 grid justify-items-start gap-3">
      <a className={buttonVariants({ size: "lg" })} href={state.download.url}>
        {t("download.button", state.download.version)}
      </a>
      <p className="text-sm text-muted-foreground">{t("download.requirement")}</p>
      <p className="mt-3 text-muted-foreground">{t("download.install")}</p>
    </div>
  );
}
