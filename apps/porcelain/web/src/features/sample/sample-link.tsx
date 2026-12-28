import { Link, Navigate } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { FlaskConicalIcon } from "@/ui/icons.ts";
import { Way } from "@/ui/way.tsx";
import { falseClaimId, sampleTopicId } from "./sample-client.ts";

const place = {
  to: "/topics/$topicId/$view",
  params: { topicId: sampleTopicId, view: "claims" },
  search: { claim: falseClaimId },
} as const;

export const ToSample = () => <Navigate {...place} replace />;

export function SampleLink({ className }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <Link {...place} className={className}>
      {t("sample.open")}
    </Link>
  );
}

export function SampleWay() {
  const { t } = useLanguage();
  return (
    <Way
      link={<Link {...place} />}
      icon={<FlaskConicalIcon aria-hidden="true" />}
      title={t("sample.open")}
      body={t("sample.open.body")}
    />
  );
}
