import { useEffect, useRef, useState } from "react";
import { accountRequest, getStoredUser, getToken } from "../../services/api";

const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "submitted", label: "Submitted" },
  { key: "under_review", label: "Under review" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_LABELS = {
  submitted: "Submitted",
  under_review: "Under review",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

function formatAppliedDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTypeName(type) {
  if (!type) return "Opportunity";
  const map = {
    hackathon: "Hackathon",
    internship: "Internship",
    coop: "Co-op",
    volunteer: "Volunteer",
    workshop: "Workshop",
    seminar: "Seminar",
  };
  return map[type.toLowerCase()] || type;
}

export default function MyApplicationsPage({ onViewOpportunity }) {
  const [account] = useState(() => ({ ...getStoredUser(), access_token: getToken() }));
  const [applications, setApplications] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const version = useRef(0);

  useEffect(() => {
    let active = true;
    let running = false;
    async function loadApplications() {
      if (!active || running || withdrawing) return;
      running = true;
      const current = ++version.current;
      try {
        const data = await accountRequest(account, "/students/applications");
        const enriched = await Promise.all(data.map(async app => {
          try {
            const opp = await accountRequest(account, `/opportunities/${app.opportunity_id}`);
            return { ...app, organization_name: opp.organization_name || "Bloom Partner", type: opp.type || "Opportunity" };
          } catch { return { ...app, organization_name: app.organization_name || "—", type: app.type || "Opportunity" }; }
        }));
        if (active && current === version.current) { setApplications(enriched); setLoadError(""); }
      } catch (err) {
        if (active && current === version.current) setLoadError(err.message);
      } finally {
        running = false;
        if (active && current === version.current) setLoading(false);
      }
    }
    loadApplications();
    const timer = window.setInterval(() => { if (!document.hidden) loadApplications(); }, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [account, withdrawing]);

  const handleWithdraw = async (appId) => {
    if (withdrawing || !window.confirm("Withdraw this application?")) return;
    version.current++;
    setWithdrawing(true); setNotice("");
    try {
      await accountRequest(account, `/students/applications/${appId}/withdraw`, { method: "PATCH" });
      setApplications(prev => prev.map(item => item.application_id === appId ? { ...item, status: "withdrawn" } : item));
      setNotice("Application withdrawn.");
    } catch (err) { setNotice(err.message); }
    finally { setWithdrawing(false); }
  };

  const filteredApps =
    activeFilter === "all"
      ? applications
      : applications.filter((app) => app.status === activeFilter);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My Applications</h1>
      <p className="mt-1 text-sm text-slate-500">
        Follow the status of the opportunities you applied to
      </p>

      {/* Filter Pills */}
      <div className="mt-5 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const isSelected = activeFilter === filter.key;
          return (
            <button
              key={filter.key}
              type="button"
              onClick={() => setActiveFilter(filter.key)}
              className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
                isSelected
                  ? "border-slate-700 bg-slate-200 font-semibold text-slate-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {notice && (
        <p className="mt-3 text-xs font-medium text-slate-700">{notice}</p>
      )}

      {loadError && <p role="alert" className="mt-3 text-sm text-red-700">Unable to load current applications: {loadError}</p>}
      {/* Applications Table */}
      <div className="mt-5 overflow-x-auto rounded-lg border border-slate-300 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading your applications...
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No applications yet. Browse opportunities and click Apply now to get started.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-xs font-semibold text-slate-800">
                <th className="px-4 py-3">Opportunity</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Applied on</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {filteredApps.map((app) => (
                <tr key={app.application_id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-medium text-slate-900">
                    {app.opportunity_title}
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">
                    {app.organization_name}
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">
                    {formatTypeName(app.type)}
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">
                    {formatAppliedDate(app.applied_at)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-block rounded-full border border-slate-400 bg-white px-3 py-0.5 text-xs font-medium text-slate-800">
                      {STATUS_LABELS[app.status] || app.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-3 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() =>
                          onViewOpportunity?.({
                            id: app.opportunity_id,
                            title: app.opportunity_title,
                            organization_name: app.organization_name,
                            type: (app.type || "hackathon").toLowerCase(),
                          })
                        }
                        className="text-slate-800 underline hover:text-slate-950 cursor-pointer"
                      >
                        View
                      </button>
                      {app.status === "submitted" && (
                        <button
                          type="button"
                          disabled={withdrawing}
                          onClick={() => handleWithdraw(app.application_id)}
                          className="text-slate-600 hover:text-red-600 cursor-pointer"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}