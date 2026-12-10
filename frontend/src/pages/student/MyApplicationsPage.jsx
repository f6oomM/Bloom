import { useEffect, useState } from "react";
import {
  apiRequest,
  getAccountData,
  getStoredUser,
  isBuiltInDemoStudent,
  isDemoToken,
  saveAccountData,
} from "../../services/api";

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

const DEMO_APPLICATIONS = [
  {
    application_id: 1,
    opportunity_id: 1,
    opportunity_title: "Riyadh Innovation Hackathon",
    organization_name: "Najd Innovation Hub",
    type: "Hackathon",
    applied_at: "2026-11-16T10:00:00",
    status: "under_review",
  },
  {
    application_id: 2,
    opportunity_id: 10,
    opportunity_title: "Software Internship in Dammam",
    organization_name: "Gulf Coast Tech Academy",
    type: "Internship",
    applied_at: "2026-11-17T10:01:00",
    status: "accepted",
  },
  {
    application_id: 3,
    opportunity_id: 3,
    opportunity_title: "Community Volunteering Day in Abha",
    organization_name: "Aseer Youth Initiative",
    type: "Volunteer",
    applied_at: "2026-11-18T10:02:00",
    status: "submitted",
  },
  {
    application_id: 4,
    opportunity_id: 15,
    opportunity_title: "Co-op Training Program in Hail",
    organization_name: "Hail Entrepreneurs Club",
    type: "Co-op",
    applied_at: "2026-11-18T10:03:00",
    status: "rejected",
  },
];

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
  const activeUser = getStoredUser();
  const [applications, setApplications] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadApplications() {
      setLoading(true);
      const user = getStoredUser();
      const savedAccount = getAccountData(user);
      const hasSavedApps = Array.isArray(savedAccount.applications);
      const fallbackList = hasSavedApps
        ? savedAccount.applications
        : isBuiltInDemoStudent(user)
        ? DEMO_APPLICATIONS
        : [];

      if (isDemoToken()) {
        if (active) {
          setApplications(fallbackList);
          setLoading(false);
        }
        return;
      }

      try {
        const data = await apiRequest("/students/applications");
        if (!active) return;
        const enriched = await Promise.all(
          data.map(async (app) => {
            try {
              const opp = await apiRequest(`/opportunities/${app.opportunity_id}`);
              return {
                ...app,
                organization_name: opp.organization_name || "Bloom Partner",
                type: opp.type || "Opportunity",
              };
            } catch {
              return {
                ...app,
                organization_name: app.organization_name || "Bloom Partner",
                type: app.type || "Opportunity",
              };
            }
          })
        );
        if (active) {
          const localExtra = hasSavedApps
            ? savedAccount.applications.filter(
                (localApp) =>
                  !enriched.some(
                    (apiApp) => apiApp.opportunity_id === localApp.opportunity_id
                  )
              )
            : [];
          const merged = [...localExtra, ...enriched];
          setApplications(merged);
          saveAccountData({ applications: merged }, user);
        }
      } catch {
        if (active) {
          setApplications(fallbackList);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadApplications();
    return () => {
      active = false;
    };
  }, [activeUser?.email, activeUser?.user_id]);

  const handleWithdraw = async (appId) => {
    setNotice("");
    if (!isDemoToken()) {
      try {
        await apiRequest(`/students/applications/${appId}/withdraw`, {
          method: "PATCH",
        });
      } catch (err) {
        setNotice(err.message);
        return;
      }
    }
    setApplications((prev) => {
      const next = prev.map((item) =>
        item.application_id === appId
          ? { ...item, status: "withdrawn" }
          : item
      );
      saveAccountData({ applications: next }, getStoredUser());
      return next;
    });
    setNotice("Application withdrawn.");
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