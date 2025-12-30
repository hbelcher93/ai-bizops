export const planBudgets = {
  Starter: { maxRequests: 200, maxTokensApprox: 80_000 },
  Pro: { maxRequests: 1000, maxTokensApprox: 400_000 },
  Business: { maxRequests: 5000, maxTokensApprox: 2_000_000 },
} as const;

export type PlanName = keyof typeof planBudgets;
