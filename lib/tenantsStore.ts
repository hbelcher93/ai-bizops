import fs from "fs";
import path from "path";
import { tenants as seedTenants } from "./tenantData";

export type Tenant = { id: string; name: string; plan: string };

const TENANTS_FILE = path.join(process.cwd(), ".tenants.json");

export function getTenants(): Tenant[] {
  try {
    return JSON.parse(fs.readFileSync(TENANTS_FILE, "utf8"));
  } catch {
    return seedTenants;
  }
}

export function getTenantById(id: string): Tenant | undefined {
  return getTenants().find((t) => t.id === id);
}

export function saveTenants(tenants: Tenant[]) {
  fs.writeFileSync(TENANTS_FILE, JSON.stringify(tenants, null, 2), "utf8");
}
