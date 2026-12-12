import type { Plan } from "@/generated/prisma/enums";

export type PlanLimits = { activeProjects: number; members: number };

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  FREE: { activeProjects: 3, members: 3 },
  PRO: { activeProjects: Infinity, members: 25 },
};

export const PLAN_LABEL: Record<Plan, string> = { FREE: "Free", PRO: "Pro" };

export function limitReached(plan: Plan, kind: keyof PlanLimits, current: number): boolean {
  return current >= PLAN_LIMITS[plan][kind];
}
