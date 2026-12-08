import type { Condition, Effect, StateVector, VariableDef } from "@/engine/types";

export function formatVarValue(
  name: string,
  value: number,
  variables: Record<string, VariableDef>,
): string {
  const unit = variables[name]?.unit;
  if (unit === "$") return `$${value}`;
  if (unit) return `${value} ${unit}`;
  return String(value);
}

export function formatDelta(
  name: string,
  delta: number,
  variables: Record<string, VariableDef>,
): string {
  const sign = delta > 0 ? "+" : "-";
  const abs = Math.abs(delta);
  const unit = variables[name]?.unit;
  if (unit === "$") return `${sign}$${abs} ${name}`;
  if (unit) return `${sign}${abs} ${unit}`;
  return `${sign}${abs} ${name}`;
}

export function formatCondition(cond: Condition): string {
  return `${cond.var} ${cond.op} ${cond.value}`;
}

export function formatEffect(effect: Effect): string {
  if (effect.op === "add") return `${effect.var} += ${effect.value}`;
  if (effect.op === "sub") return `${effect.var} -= ${effect.value}`;
  return `${effect.var} := ${effect.value}`;
}

export function formatStateInline(
  state: StateVector,
  variables: Record<string, VariableDef>,
): string {
  return Object.entries(state)
    .map(([k, v]) => `${k}=${formatVarValue(k, v, variables)}`)
    .join("  ·  ");
}
