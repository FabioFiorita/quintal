import { useTopic } from "@porcelain/client";
import type { Locale } from "@quintal/i18n/locales";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  parseSearchWith,
  RouterProvider,
  stringifySearchWith,
} from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { KeepChoice } from "@/features/projects/project-sync.tsx";
import { Embedded } from "@/features/topic/panes.ts";
import { placeSchema } from "@/features/topic/place.ts";
import { TopicPage } from "@/features/topic/topic-page.tsx";
import { views, type View } from "@/features/topic/views.ts";
import { LanguageProvider } from "@/language.tsx";
import { KeysWithin } from "@/ui/hooks/use-keys.ts";
import { Guide } from "./guide.tsx";
import { falseClaimId, sampleTopicId, type SampleAdditions } from "./sample-client.ts";
import { SampleData } from "./sample-data.tsx";

export type { SampleAdditions } from "./sample-client.ts";

interface Embed {
  readonly locale: Locale;
  readonly additions: SampleAdditions;
}

export function SampleWorkspace({
  action,
  ...embed
}: Embed & { action: (done: boolean) => ReactNode }) {
  return (
    <Stage {...embed}>
      <Embedded value="workspace">
        <div className="flex h-full flex-col pt-2">
          <Guide action={action} />
          <div className="min-h-0 flex-1 wide:pl-2">
            <Review start={`claims?claim=${falseClaimId}`} />
          </div>
        </div>
      </Embedded>
    </Stage>
  );
}

export function SamplePane({ start, ...embed }: Embed & { start: `${View}${string}` }) {
  return (
    <Stage {...embed}>
      <Embedded value="pane">
        <Review start={start} />
      </Embedded>
    </Stage>
  );
}

export function SampleKeeping(embed: Embed) {
  return (
    <Stage {...embed}>
      <Keeping />
    </Stage>
  );
}

function Stage({ locale, additions, children }: Embed & { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  return (
    <LanguageProvider locale={locale}>
      <SampleData additions={additions}>
        <div ref={stage} className="h-full text-sm">
          <KeysWithin value={stage}>{children}</KeysWithin>
        </div>
      </SampleData>
    </LanguageProvider>
  );
}

function Review({ start }: { start: string }) {
  const [router] = useState(() => sampleRouter(start));
  return <RouterProvider router={router} />;
}

const asWritten = (value: string) => value;
const keepPageStill = () => false;

function sampleRouter(start: string) {
  const root = createRootRoute();
  const topic = createRoute({
    getParentRoute: () => root,
    path: "/topics/$topicId/$view",
    validateSearch: placeSchema,
    params: {
      parse: ({ topicId, view: asked }) => ({
        topicId,
        view: views.find((view) => view === asked) ?? "claims",
      }),
    },
    component: TopicPage,
  });
  const router = createRouter({
    routeTree: root.addChildren([topic]),
    history: createMemoryHistory({ initialEntries: [`/topics/${sampleTopicId}/${start}`] }),
    parseSearch: parseSearchWith(asWritten),
    stringifySearch: stringifySearchWith(String),
  });
  router.update({ ...router.options, scrollRestoration: keepPageStill });
  return router;
}

function Keeping() {
  const { data: detail } = useTopic(sampleTopicId);
  if (!detail) return null;
  return (
    <div className="flex flex-col gap-4">
      <KeepChoice project={detail.project} topicId={sampleTopicId} />
    </div>
  );
}
