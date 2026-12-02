"use client";

import { useState } from "react";
import { LinkButton } from "../../ui/link-button.tsx";
import { RadioCard, RadioGroup } from "../../ui/radio.tsx";

const plans = ["yearly", "weekly"] as const;
type Plan = (typeof plans)[number];

export interface PlanText {
  label: string;
  cta: string;
  href: string;
  options: Record<Plan, { name: string; note: string; price: string; per: string; fine: string }>;
}

export function Plans({ text }: { text: PlanText }) {
  const [plan, setPlan] = useState<Plan>("yearly");
  return (
    <div className="grid gap-3">
      <RadioGroup label={text.label} value={plan} layout="cards" onValueChange={setPlan}>
        {plans.map((id) => {
          const option = text.options[id];
          return (
            <RadioCard key={id} value={id}>
              <span className="grid">
                <b className="text-[18px]">{option.name}</b>
                <span className="text-[14px] text-text-quiet">{option.note}</span>
              </span>
              <span className="grid text-right text-[20px] font-bold tabular-nums">
                {option.price}
                <small className="text-[13px] font-medium text-text-quiet">{option.per}</small>
              </span>
            </RadioCard>
          );
        })}
      </RadioGroup>
      <LinkButton href={text.href} wide>
        {text.cta}
      </LinkButton>
      <p className="text-center text-[14px] text-text-quiet" aria-live="polite">
        {text.options[plan].fine}
      </p>
    </div>
  );
}
