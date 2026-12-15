import { computeSampleSizePerArm } from "../lib/stats";

const BASELINE_ACTIVATION_PCT = 37.0;
const DAILY_SIGNUPS = 153;

export interface ExperimentProposal {
  id: string;
  rank: number;
  title: string;
  hypothesis: string;
  primaryMetric: string;
  guardrailMetric: string;
  sampleSizePerArm: number;
  estimatedDays: number;
  mdeRelativePct: number;
}

export interface JourneyContext {
  touchpoint: string;
  friction: string;
  opportunity: string;
  benchmarkStepConvPct: number;
}

export const STEP_JOURNEY_CONTEXT: Record<string, JourneyContext> = {
  visit: {
    touchpoint: "Landing page & channel entry",
    friction: "Unclear value proposition or slow above-the-fold load on mobile.",
    opportunity: "Align hero copy with acquisition channel intent.",
    benchmarkStepConvPct: 100,
  },
  sign_up: {
    touchpoint: "Account creation & OAuth gate",
    friction: "Multi-field forms and password rules cause 54% visitor abandonment.",
    opportunity: "One-click OAuth and progressive profiling.",
    benchmarkStepConvPct: 38.0,
  },
  activate: {
    touchpoint: "First-run onboarding & aha-moment",
    friction:
      "63% drop-off: blank dashboard paralysis and mandatory email verification mid-flow.",
    opportunity:
      "Ship guided 3-step checklist, sample workspace, and deferred verification.",
    benchmarkStepConvPct: 48.0,
  },
  purchase: {
    touchpoint: "Checkout & plan upgrade",
    friction: "Pricing uncertainty before experiencing recurring product value.",
    opportunity: "Trigger upgrade prompt immediately after first activation milestone.",
    benchmarkStepConvPct: 58.0,
  },
};

export const QUEUED_EXPERIMENTS: ExperimentProposal[] = [
  {
    id: "exp-1",
    rank: 1,
    title: "Guided 3-step first-value checklist",
    hypothesis:
      "If new signups see an interactive 3-step checklist immediately after account creation, then Sign up to Activate conversion will increase from 37.0% to 44.4% (+20% relative lift) because users reach their aha-moment without blank-state confusion.",
    primaryMetric: "Sign up to Activate rate within 24 hours",
    guardrailMetric: "Median time-to-purchase and 7-day support ticket rate",
    sampleSizePerArm: computeSampleSizePerArm(BASELINE_ACTIVATION_PCT, 20),
    estimatedDays: Math.ceil((computeSampleSizePerArm(BASELINE_ACTIVATION_PCT, 20) * 2) / DAILY_SIGNUPS),
    mdeRelativePct: 20,
  },
  {
    id: "exp-2",
    rank: 2,
    title: "Pre-populated sample workspace on signup",
    hypothesis:
      "If users land in a pre-populated sample workspace instead of an empty dashboard, then activation will rise by +15% relative (37.0% to 42.5%) because they can experience core product value in under 90 seconds before connecting live data.",
    primaryMetric: "Share of signed-up users completing first activation event",
    guardrailMetric: "Purchase conversion rate among activated users (baseline 64.7%)",
    sampleSizePerArm: computeSampleSizePerArm(BASELINE_ACTIVATION_PCT, 15),
    estimatedDays: Math.ceil((computeSampleSizePerArm(BASELINE_ACTIVATION_PCT, 15) * 2) / DAILY_SIGNUPS),
    mdeRelativePct: 15,
  },
  {
    id: "exp-3",
    rank: 3,
    title: "Defer email verification until first action",
    hypothesis:
      "If we defer mandatory email verification until after the user completes their first activation event, then Sign up to Activate conversion will increase by +12% relative (37.0% to 41.4%) by removing inbox-switching friction mid-flow.",
    primaryMetric: "Sign up to Activate conversion rate",
    guardrailMetric: "Spam/invalid account rate and Purchase rate",
    sampleSizePerArm: computeSampleSizePerArm(BASELINE_ACTIVATION_PCT, 12),
    estimatedDays: Math.ceil((computeSampleSizePerArm(BASELINE_ACTIVATION_PCT, 12) * 2) / DAILY_SIGNUPS),
    mdeRelativePct: 12,
  },
];
