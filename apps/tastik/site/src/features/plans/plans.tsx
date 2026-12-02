"use client";

import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { useState } from "react";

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
    <div className="plans">
      <RadioGroup
        className="plan-list"
        aria-label={text.label}
        value={plan}
        onValueChange={(value) => {
          if (value !== null) setPlan(value as Plan);
        }}
      >
        {plans.map((id) => {
          const option = text.options[id];
          return (
            <label className="plan" key={id}>
              <Radio value={id} className="plan-radio">
                <RadioIndicator className="plan-dot" />
              </Radio>
              <span className="plan-name">
                <b>{option.name}</b>
                <span>{option.note}</span>
              </span>
              <span className="plan-price">
                {option.price}
                <small>{option.per}</small>
              </span>
            </label>
          );
        })}
      </RadioGroup>
      <a className="cta" href={text.href}>
        {text.cta}
      </a>
      <p className="fine" aria-live="polite">
        {text.options[plan].fine}
      </p>
    </div>
  );
}
