import {
  CAFE_STAMP_DEMO,
  FESTIVAL_BLACKSMITH_DEMO,
} from "./demo-scenarios-economy";
import {
  SUBJECTIVE_POLICY_DEMO,
  VOUCHER_CHURN_DEMO,
} from "./demo-scenarios-fintech";
import type { DemoScenario } from "./types";

export const DEMO_SCENARIOS: DemoScenario[] = [
  FESTIVAL_BLACKSMITH_DEMO,
  CAFE_STAMP_DEMO,
  VOUCHER_CHURN_DEMO,
  SUBJECTIVE_POLICY_DEMO,
];

export function getDemoById(id: string): DemoScenario {
  return DEMO_SCENARIOS.find((d) => d.id === id) ?? DEMO_SCENARIOS[0];
}
