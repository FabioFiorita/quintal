import { ChevronDownIcon } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { landing } from "./styles.ts";

export interface Question {
  question: string;
  answer: string;
  link?: { text: string; href: string };
}

function answerWithLink({ answer, link }: Question): ReactNode {
  const at = link ? answer.indexOf(link.text) : -1;
  if (!link || at === -1) return answer;
  return (
    <>
      {answer.slice(0, at)}
      <a className="font-medium text-foreground underline underline-offset-4" href={link.href}>
        {link.text}
      </a>
      {answer.slice(at + link.text.length)}
    </>
  );
}

export function Questions({ title, questions }: { title: string; questions: readonly Question[] }) {
  return (
    <section
      className={cn(
        landing.section,
        "grid gap-8 xl:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)] xl:gap-16",
      )}
      aria-labelledby="questions-title"
    >
      <h2 id="questions-title" className={landing.heading}>
        {title}
      </h2>
      <div className="grid">
        {questions.map((entry) => (
          <details
            key={entry.question}
            className="group border-b border-border first:border-t"
            name="questions"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              <span className="text-balance">{entry.question}</span>
              <ChevronDownIcon
                className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="max-w-[60ch] pb-5 text-muted-foreground">{answerWithLink(entry)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
