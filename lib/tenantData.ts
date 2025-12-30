export type Tenant = { id: string; name: string; plan: string };
export type Kpis = { mrr: number; growth: number; churn: number; aov: number };
export type SalesPoint = { month: string; revenue: number; leads: number };

export const tenants: Tenant[] = [
  { id: "acme", name: "Acme Plumbing", plan: "Pro" },
  { id: "luna", name: "Luna Bakery", plan: "Starter" },
  { id: "nimbus", name: "Nimbus Fitness", plan: "Business" },
];

export const kpisByTenant: Record<string, Kpis> = {
  acme: { mrr: 18250, growth: 7.4, churn: 1.2, aov: 248 },
  luna: { mrr: 8250, growth: 3.1, churn: 0.8, aov: 19 },
  nimbus: { mrr: 12040, growth: 5.6, churn: 2.1, aov: 56 },
};

export const salesDataByTenant: Record<string, SalesPoint[]> = {
  acme: [
    { month: "Jan", revenue: 12000, leads: 40 },
    { month: "Feb", revenue: 14000, leads: 50 },
    { month: "Mar", revenue: 13500, leads: 46 },
    { month: "Apr", revenue: 15000, leads: 52 },
    { month: "May", revenue: 16200, leads: 60 },
    { month: "Jun", revenue: 17100, leads: 58 },
  ],
  luna: [
    { month: "Jan", revenue: 6000, leads: 90 },
    { month: "Feb", revenue: 7000, leads: 110 },
    { month: "Mar", revenue: 7200, leads: 120 },
    { month: "Apr", revenue: 7800, leads: 128 },
    { month: "May", revenue: 8200, leads: 140 },
    { month: "Jun", revenue: 8400, leads: 142 },
  ],
  nimbus: [
    { month: "Jan", revenue: 9000, leads: 55 },
    { month: "Feb", revenue: 9700, leads: 60 },
    { month: "Mar", revenue: 9900, leads: 62 },
    { month: "Apr", revenue: 10400, leads: 66 },
    { month: "May", revenue: 11200, leads: 72 },
    { month: "Jun", revenue: 12040, leads: 75 },
  ],
};
