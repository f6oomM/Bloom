import { useEffect, useState } from "react";
import CoverImage from "../../components/student/CoverImage";
import {
  apiRequest,
  getAccountData,
  getStoredUser,
  isDemoToken,
  saveAccountData,
} from "../../services/api";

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

function shouldFallbackLocally(err) {
  if (isDemoToken()) return true;
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg === "failed to fetch" ||
    msg.includes("networkerror") ||
    msg.includes("invalid or expired") ||
    msg.includes("something went wrong")
  );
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

  useEffect(() => {
    if (!opportunity?.id) return;
    setDetails(opportunity);
    apiRequest(`/opportunities/${opportunity.id}`)
      .then((data) => setDetails({ ...opportunity, ...data }))
      .catch(() => setDetails(opportunity));
  }, [opportunity]);

  if (!details) return null;

  const saveApplicationLocally = () => {
    const activeUser = getStoredUser();
    const current = getAccountData(activeUser);
    const existingApps = Array.isArray(current.applications)
      ? current.applications
      : [];

    const alreadyApplied = existingApps.some(
      (a) => a.opportunity_id === details.id && a.status !== "withdrawn"
    );
    if (alreadyApplied) {
      setFeedback({
        type: "success",
        text: "You already applied to this opportunity.",
      });
      setShowApplyForm(false);
      return;
    }

    const newApp = {
      application_id: Date.now(),
      opportunity_id: details.id,
      opportunity_title: details.title,
      organization_name: details.organization_name || "Bloom Partner",
      type: details.type || "hackathon",
      applied_at: new Date().toISOString(),
      status: "submitted",
      message: applyMessage.trim() || "",
    };

    saveAccountData(
      { applications: [newApp, ...existingApps] },
      activeUser
    );
    setApplyMessage("");
    setShowApplyForm(false);
    setFeedback({
      type: "success",
      text: "Application submitted and saved to your account.",
    });
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (isGuest) {
      onRequireAuth?.("apply to opportunities");
      return;
    }

    setSubmitting(true);
    setFeedback({ type: "", text: "" });

    if (isDemoToken()) {
      saveApplicationLocally();
      setSubmitting(false);
      return;
    }

    try {
      const res = await apiRequest("/students/applications", {
        method: "POST",
        body: JSON.stringify({
          opportunity_id: details.id,
          message: applyMessage.trim() || null,
        }),
      });
      saveApplicationLocally();
      setFeedback({
        type: "success",
        text: res?.message || "Application submitted and saved to your account.",
      });
      setShowApplyForm(false);
    } catch (err) {
      if (shouldFallbackLocally(err)) {
        saveApplicationLocally();
      } else {
        setFeedback({ type: "error", text: err.message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const saveEventLocally = () => {
    const activeUser = getStoredUser();
    const current = getAccountData(activeUser);
    const existingEvents = Array.isArray(current.calendarEvents)
      ? current.calendarEvents
      : [];

    const alreadySaved = existingEvents.some(
      (ev) => ev.opportunity_id === details.id || ev.title === details.title
    );
    if (alreadySaved) {
      setFeedback({
        type: "success",
        text: "This event is already saved in your calendar.",
      });
      return;
    }

    const newEvent = {
      event_id: Date.now(),
      opportunity_id: details.id,
      title: details.title,
      start_date:
        details.start_date ||
        details.application_deadline ||
        new Date().toISOString(),
      city: details.is_online ? "Online" : details.city || "Saudi Arabia",
      remind_at: null,
    };

    saveAccountData(
      { calendarEvents: [...existingEvents, newEvent] },
      activeUser
    );
    setFeedback({
      type: "success",
      text: "Saved to your calendar for your account.",
    });
  };

  const handleSaveToCalendar = async () => {
    if (isGuest) {
      onRequireAuth?.("save events to your calendar");
      return;
    }

    setFeedback({ type: "", text: "" });

    if (isDemoToken()) {
      saveEventLocally();
      return;
    }

    try {
      const res = await apiRequest("/students/calendar", {
        method: "POST",
        body: JSON.stringify({
          opportunity_id: details.id,
          remind_at: null,
        }),
      });
      saveEventLocally();
      setFeedback({
        type: "success",
        text: res?.message || "Saved to your calendar.",
      });
    } catch (err) {
      if (shouldFallbackLocally(err)) {
        saveEventLocally();
      } else {
        setFeedback({ type: "error", text: err.message });
      }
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
          {showApplyForm && (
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
                  disabled={submitting}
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

          <div>
            <p className="text-xs font-bold text-slate-800">
              Application deadline
            </p>
            <p className="mt-0.5 text-sm text-slate-700">
              {formatSingleDate(details.application_deadline)}
            </p>
          </div>

          {details.max_team_size && (
            <div>
              <p className="text-xs font-bold text-slate-800">Team size</p>
              <p className="mt-0.5 text-sm text-slate-700">
                Up to {details.max_team_size} members
              </p>
            </div>
          )}

          <div className="pt-2 space-y-2.5">
            {details.requires_application !== false && (
              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onRequireAuth?.("apply to opportunities");
                    return;
                  }
                  setShowApplyForm(true);
                }}
                className="w-full rounded-md border border-slate-700 bg-slate-200 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer"
              >
                Apply now
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveToCalendar}
              className="w-full rounded-md border border-slate-700 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
            >
              ♡ Save to calendar
            </button>

            <button
              type="button"
              onClick={() => onFindTeam(details)}
              className="w-full rounded-md border border-slate-700 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
            >
              Find a team
            </button>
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