"use client";

import { useEffect, useState } from "react";

type Row = {
  tenant: { id: string; name: string; plan: string };
  plan: string;
  budget: { maxRequests: number; maxTokensApprox: number };
  usage: { month: string; tenantId: string; requests: number; tokensApprox: number };
  remaining: { requests: number; tokensApprox: number };
};

const PLANS = ["Starter", "Pro", "Business"] as const;

export default function AdminTenants() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  // local UI state for edits + messages
  const [planDraft, setPlanDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/admin/tenants");
    const j = await r.json();
    const nextRows: Row[] = j.rows ?? [];
    setRows(nextRows);

    // initialize draft plans from server
    const drafts: Record<string, string> = {};
    nextRows.forEach((row) => {
      drafts[row.tenant.id] = row.tenant.plan ?? row.plan ?? "Starter";
    });
    setPlanDraft(drafts);

    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setTenantMessage = (tenantId: string, text: string) => {
    setMsg((m) => ({ ...m, [tenantId]: text }));
    // auto-clear after a moment
    window.setTimeout(() => {
      setMsg((m) => {
        const copy = { ...m };
        delete copy[tenantId];
        return copy;
      });
    }, 2500);
  };

  const savePlan = async (tenantId: string) => {
    const plan = planDraft[tenantId] ?? "Starter";
    setSaving((s) => ({ ...s, [tenantId]: true }));

    try {
      const r = await fetch("/api/admin/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setPlan", tenantId, plan }),
      });
      const j = await r.json();

      if (!r.ok) {
        setTenantMessage(tenantId, j?.error ?? "Failed to save plan");
      } else {
        setTenantMessage(tenantId, "Plan updated ✅");
        await load(); // refresh budgets/remaining
      }
    } catch {
      setTenantMessage(tenantId, "Network error saving plan");
    } finally {
      setSaving((s) => ({ ...s, [tenantId]: false }));
    }
  };

  const resetUsage = async (tenantId: string) => {
    setSaving((s) => ({ ...s, [tenantId]: true }));

    try {
      const r = await fetch("/api/admin/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resetUsage", tenantId }),
      });
      const j = await r.json();

      if (!r.ok) {
        setTenantMessage(tenantId, j?.error ?? "Failed to reset usage");
      } else {
        setTenantMessage(tenantId, "Usage reset ✅");
        await load();
      }
    } catch {
      setTenantMessage(tenantId, "Network error resetting usage");
    } finally {
      setSaving((s) => ({ ...s, [tenantId]: false }));
    }
  };

  if (loading) return <div className="p-6 text-sm text-gray-600">Loading admin…</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto p-6">
        <h1 className="text-xl font-semibold">Owner Admin</h1>
        <p className="text-sm text-gray-600 mt-1">
          Manage tenants + plans + monthly AI usage
        </p>

        <div className="mt-4 overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-left">
                <th className="p-3">Tenant</th>
                <th className="p-3">Plan</th>
                <th className="p-3">Requests</th>
                <th className="p-3">Tokens (approx)</th>
                <th className="p-3">Remaining</th>
                <th className="p-3">View</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r) => {
                const id = r.tenant.id;
                const draft = planDraft[id] ?? r.tenant.plan ?? "Starter";
                const isBusy = !!saving[id];

                return (
                  <tr key={id} className="border-t align-top">
                    <td className="p-3">
                      <div className="font-medium">{r.tenant.name}</div>
                      <div className="text-xs text-gray-500 font-mono">{id}</div>
                      {msg[id] && (
                        <div className="mt-2 text-xs text-gray-700">{msg[id]}</div>
                      )}
                    </td>

                    <td className="p-3">
                      <select
                        className="rounded-md border px-2 py-1 bg-white"
                        value={draft}
                        disabled={isBusy}
                        onChange={(e) =>
                          setPlanDraft((p) => ({ ...p, [id]: e.target.value }))
                        }
                      >
                        {PLANS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-3">
                      {r.usage.requests}/{r.budget.maxRequests}
                    </td>

                    <td className="p-3">
                      {r.usage.tokensApprox}/{r.budget.maxTokensApprox}
                    </td>

                    <td className="p-3">
                      <div className="text-xs text-gray-600">req: {r.remaining.requests}</div>
                      <div className="text-xs text-gray-600">tok: {r.remaining.tokensApprox}</div>
                    </td>

                    <td className="p-3">
                      <a
                        className="text-indigo-600 hover:underline"
                        href={`/dashboard?tenant=${encodeURIComponent(id)}`}
                      >
                        View
                      </a>
                    </td>

                    <td className="p-3">
                      <div className="flex flex-col gap-2">
                        <button
                          className="rounded-md border px-3 py-1 text-sm hover:bg-gray-50 disabled:opacity-60"
                          disabled={isBusy}
                          onClick={() => savePlan(id)}
                        >
                          {isBusy ? "Working…" : "Save plan"}
                        </button>

                        <button
                          className="rounded-md border px-3 py-1 text-sm hover:bg-gray-50 disabled:opacity-60"
                          disabled={isBusy}
                          onClick={() => resetUsage(id)}
                          title="Resets current month's usage for this tenant"
                        >
                          {isBusy ? "Working…" : "Reset usage"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!rows.length && (
                <tr>
                  <td className="p-3 text-gray-600" colSpan={7}>
                    No tenants found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 text-xs text-gray-500">
          Notes: Plan changes are saved in <span className="font-mono">.tenants.json</span>.
          Usage resets affect only the current month in <span className="font-mono">.usage-ledger.json</span>.
        </div>
      </div>
    </div>
  );
}
