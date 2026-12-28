import { useProjects } from "@porcelain/client";
import { useState } from "react";
import { getRouteApi, Navigate, useNavigate } from "@tanstack/react-router";
import { Loaded } from "@/features/loaded.tsx";
import { Gate } from "@/features/pairing/gate.tsx";
import { PairForm } from "@/features/pairing/pair-form.tsx";
import { RepositoryPicker } from "@/features/projects/repository-picker.tsx";
import { useLanguage } from "@/language.tsx";
import { QuestionStep } from "./question-step.tsx";
import { StepCard } from "./step-card.tsx";
import { WelcomeBar } from "./welcome-bar.tsx";

const route = getRouteApi("/welcome");

export function WelcomePage() {
  const { step, project } = route.useSearch();
  const [arrived, setArrived] = useState(false);
  return (
    <div className="flex h-dvh flex-col bg-background">
      <WelcomeBar step={step} />
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-4 pb-10 wide:pt-[8dvh]">
        <div className="mx-auto max-w-140">
          <Gate stranger={<ConnectStep onConnected={() => setArrived(true)} />}>
            {step === "question" ? (
              <QuestionStep projectId={project} />
            ) : arrived ? (
              <Arrived />
            ) : (
              <RepositoryStep />
            )}
          </Gate>
        </div>
      </main>
    </div>
  );
}

function ConnectStep({ onConnected }: { onConnected: () => void }) {
  const { t } = useLanguage();
  return (
    <StepCard title={t("pair.title")} body={t("welcome.connect.body")}>
      <PairForm onConnected={onConnected} />
    </StepCard>
  );
}

function Arrived() {
  return (
    <Loaded query={useProjects()}>
      {(projects) => (projects.length > 0 ? <Navigate to="/" replace /> : <RepositoryStep />)}
    </Loaded>
  );
}

function RepositoryStep() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  return (
    <StepCard title={t("welcome.repository")} body={t("welcome.repository.body")}>
      <RepositoryPicker
        onAdded={({ id }) =>
          void navigate({ to: "/welcome", search: { step: "question", project: id } })
        }
      />
    </StepCard>
  );
}
