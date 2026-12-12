import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";

// Shown to the team leader: who asked to join, with Accept / Decline.
export default function LeaderRequests({ teamId, onChanged }) {
  const [requests, setRequests] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setRequests(await apiRequest(`/students/teams/${teamId}/join-requests`));
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  const answer = async (requestId, decision) => {
    setBusyId(requestId);
    setError("");
    try {
      await apiRequest(`/students/teams/join-requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const pending = requests.filter((r) => r.status === "pending");

  return (
    <div className="mt-4 border-t border-slate-200 pt-3">
      <p className="text-xs font-bold text-slate-800">
        Join requests ({pending.length} waiting)
      </p>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {requests.length === 0 && (
        <p className="mt-1 text-xs text-slate-500">No one has asked to join yet.</p>
      )}
      <ul className="mt-2 space-y-2">
        {requests.map((r) => (
          <li
            key={r.request_id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-3 py-2"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">{r.student_name}</p>
              {r.message && (
                <p className="text-xs text-slate-600">“{r.message}”</p>
              )}
            </div>
            {r.status === "pending" ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyId === r.request_id}
                  onClick={() => answer(r.request_id, "accepted")}
                  className="rounded-md border border-slate-700 bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-900 hover:bg-slate-300 disabled:opacity-50 cursor-pointer"
                >
                  Accept
                </button>
                <button
                  type="button"
                  disabled={busyId === r.request_id}
                  onClick={() => answer(r.request_id, "declined")}
                  className="rounded-md border border-slate-400 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  Decline
                </button>
              </div>
            ) : (
              <span className="rounded-full border border-slate-400 px-3 py-0.5 text-xs capitalize text-slate-800">
                {r.status}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
