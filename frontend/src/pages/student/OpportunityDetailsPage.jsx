import { useEffect, useState } from "react";
import CoverImage from "../../components/student/CoverImage";
import { apiRequest, isBackendUnavailable } from "../../services/api";

function formatDateRange(start, end) {
  if (!start) return "Dates to be announced";
  const s = new Date(start).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  if (!end) {
    return new Date(start).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
  const e = new Date(end).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${s} – ${e}`;
}

function formatSingleDate(dateString) {
  if (!dateString) return "No deadline";
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function deadlinePassed(deadline, now) {
  if (!deadline) return false;
  // The backend stores UTC timestamps without an offset.
  const timestamp = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(deadline) ? deadline : `${deadline}Z`);
  return Number.isFinite(timestamp) && timestamp <= now;
}

function requestError(err) {
  return isBackendUnavailable(err) ? "Cannot reach the server. Please try again." : err.message;
}

export default function OpportunityDetailsPage({
  opportunity,
  isGuest = false,
  onRequireAuth,
  onBack,
  onFindTeam,
}) {
  const [details, setDetails] = useState(opportunity);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [applyMessage, setApplyMessage] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifiedId, setVerifiedId] = useState(null);
  const [actionState, setActionState] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const id = opportunity?.id;
    let active = true;
    setDetails(opportunity);
    setVerifiedId(null);
    setActionState(null);
    setLoadError("");
    setFeedback({ type: "", text: "" });
    setShowApplyForm(false);
    setApplyMessage("");
    if (!id) return;
    Promise.all([
      apiRequest(`/opportunities/${id}`),
      isGuest ? Promise.resolve(null) : apiRequest(`/students/opportunities/${id}/action-state`),
    ]).then(([data, state]) => {
      if (!active) return;
      setDetails({ ...opportunity, ...data });
      setActionState(state);
      setVerifiedId(id);
    }).catch(err => {
      if (active) setLoadError(requestError(err));
    });
    return () => { active = false; };
  }, [opportunity, isGuest]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!details) return null;

  const ready = verifiedId === opportunity?.id && (isGuest || actionState !== null);
  const requiresApplication = details.requires_application !== false;
  const closed = deadlinePassed(details.application_deadline, now);
  const alreadyApplied = Boolean(actionState?.already_applied);
  const alreadySaved = Boolean(actionState?.already_saved);
  const canApply = ready && requiresApplication && !closed && !alreadyApplied;
  const teamEligible = details.type === "hackathon" || Number(details.max_team_size) > 1;

  const handleApply = async (e) => {
    e.preventDefault();
    if (isGuest) {
      onRequireAuth?.("apply to opportunities");
      return;
    }
    if (!canApply || submitting || deadlinePassed(details.application_deadline, Date.now())) return;
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest("/students/applications", {
        method: "POST",
        body: JSON.stringify({ opportunity_id: details.id, message: applyMessage.trim() || null }),
      });
      setActionState(state => ({ ...state, already_applied: true }));
      setApplyMessage("");
      setShowApplyForm(false);
      setFeedback({ type: "success", text: res?.message || "Application submitted successfully." });
    } catch (err) {
      if (err.status === 409) {
        setActionState(state => ({ ...state, already_applied: true }));
        setShowApplyForm(false);
      }
      setFeedback({ type: "error", text: requestError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveToCalendar = async () => {
    if (isGuest) {
      onRequireAuth?.("save events to your calendar");
      return;
    }
    if (!ready || alreadySaved || saving) return;
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest("/students/calendar", {
        method: "POST",
        body: JSON.stringify({ opportunity_id: details.id, remind_at: null }),
      });
      setActionState(state => ({ ...state, already_saved: true }));
      setFeedback({ type: "success", text: res?.message || "Saved to your calendar." });
    } catch (err) {
      if (err.status === 409) setActionState(state => ({ ...state, already_saved: true }));
      setFeedback({ type: "error", text: requestError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <button
        type="button"
        onClick={onBack}
        className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        ‹ Back to opportunities
      </button>

      <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Main Content */}
        <section className="lg:col-span-8">
          <CoverImage src={details.image_url} type={details.type} className="h-56" />

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            {details.title}
          </h1>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>
              Posted by {details.organization_name || "Bloom Partner Organization"}
            </span>
            <span>·</span>
            <span className="rounded-full border border-slate-400 px-2.5 py-0.5 text-xs capitalize text-slate-800">
              {details.type}
            </span>
          </div>

          <div className="mt-6">
            <h2 className="text-sm font-bold text-slate-900">Description</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {details.description}
            </p>
          </div>

          {details.interests && details.interests.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-bold text-slate-900">Interests</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {details.interests.map((interest) => (
                  <span
                    key={interest}
                    className="rounded-full border border-slate-400 bg-white px-3 py-1 text-xs text-slate-800"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6">
            <h2 className="text-sm font-bold text-slate-900">Required Skills</h2>
            {details.required_skills?.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {details.required_skills.map(skill => <span key={skill} className="rounded-full border border-slate-400 bg-white px-3 py-1 text-xs text-slate-800">{skill}</span>)}
              </div>
            ) : <p className="mt-1.5 text-sm text-slate-600">No specific skills listed.</p>}
          </div>

          {/* Optional Apply Message Box */}
          {showApplyForm && canApply && (
            <form
              onSubmit={handleApply}
              className="mt-6 rounded-xl border border-slate-300 bg-white p-5"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Submit Application
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Your Bloom student profile will be shared automatically with the
                organization.
              </p>
              <textarea
                rows={3}
                value={applyMessage}
                onChange={(e) => setApplyMessage(e.target.value)}
                placeholder="Optional note to the organizer..."
                className="mt-3 w-full rounded-md border border-slate-300 bg-slate-50 p-2.5 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
              />
              <div className="mt-3 flex gap-2.5">
                <button
                  type="submit"
                  disabled={submitting || !canApply}
                  className="rounded-md border border-slate-700 bg-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer"
                >
                  {submitting ? "Sending..." : "Confirm application"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowApplyForm(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Right Sidebar Metadata + Action Buttons */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-300 bg-white p-5 self-start space-y-4">
          <div>
            <p className="text-xs font-bold text-slate-800">Location</p>
            <p className="mt-0.5 text-sm text-slate-700">
              {details.is_online ? "Online" : details.city || "Saudi Arabia"}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-800">Dates</p>
            <p className="mt-0.5 text-sm text-slate-700">
              {formatDateRange(details.start_date, details.end_date)}
            </p>
          </div>

          {ready && (requiresApplication ? (
            <div>
              <p className="text-xs font-bold text-slate-800">Application deadline</p>
              <p className="mt-0.5 text-sm text-slate-700">{formatSingleDate(details.application_deadline)}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-700">No application required.</p>
          ))}

          {details.max_team_size && (
            <div>
              <p className="text-xs font-bold text-slate-800">Team size</p>
              <p className="mt-0.5 text-sm text-slate-700">
                Up to {details.max_team_size} members
              </p>
            </div>
          )}

          <div className="pt-2 space-y-2.5">
            {!ready && <p className="text-xs text-slate-600">{loadError || "Checking opportunity availability..."}</p>}
            {ready && requiresApplication && (
              <button
                type="button"
                disabled={!canApply || submitting}
                onClick={() => {
                  if (isGuest) {
                    onRequireAuth?.("apply to opportunities");
                    return;
                  }
                  setShowApplyForm(true);
                }}
                className="w-full rounded-md border border-slate-700 bg-slate-200 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {alreadyApplied ? "Already applied" : closed ? "Applications closed" : "Apply now"}
              </button>
            )}

            <button
              type="button"
              disabled={!ready || alreadySaved || saving}
              onClick={handleSaveToCalendar}
              className="w-full rounded-md border border-slate-700 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {alreadySaved ? "✓ Saved to calendar" : saving ? "Saving..." : "♡ Save to calendar"}
            </button>

            {ready && teamEligible && (
              <button
                type="button"
                onClick={() => onFindTeam(details)}
                className="w-full rounded-md border border-slate-700 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
              >
                Find a team
              </button>
            )}
          </div>

          {feedback.text && (
            <p
              className={`text-xs font-medium ${
                feedback.type === "error" ? "text-red-600" : "text-emerald-700"
              }`}
            >
              {feedback.text}
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}