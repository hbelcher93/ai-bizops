import fs from "fs";
import path from "path";

type UsageRecord = {
  month: string; // YYYY-MM
  tenantId: string;
  requests: number;
  tokensApprox: number;
};

const FILE = path.join(process.cwd(), ".usage-ledger.json");

function monthKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function readAll(): UsageRecord[] {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return [];
  }
}

function writeAll(rows: UsageRecord[]) {
  fs.writeFileSync(FILE, JSON.stringify(rows, null, 2), "utf8");
}

export function getUsage(tenantId: string) {
  const month = monthKey();
  const rows = readAll();
  const row = rows.find((r) => r.month === month && r.tenantId === tenantId);
  return row ?? { month, tenantId, requests: 0, tokensApprox: 0 };
}

export function addUsage(tenantId: string, tokensApprox: number) {
  const month = monthKey();
  const rows = readAll();
  const idx = rows.findIndex((r) => r.month === month && r.tenantId === tenantId);

  if (idx === -1) {
    rows.push({ month, tenantId, requests: 1, tokensApprox });
  } else {
    rows[idx].requests += 1;
    rows[idx].tokensApprox += tokensApprox;
  }

  writeAll(rows);
  return rows[idx === -1 ? rows.length - 1 : idx];
}

export function budgetExceeded(tenantId: string, limit: { maxRequests: number; maxTokensApprox: number }) {
  const u = getUsage(tenantId);
  return u.requests >= limit.maxRequests || u.tokensApprox >= limit.maxTokensApprox;
}
