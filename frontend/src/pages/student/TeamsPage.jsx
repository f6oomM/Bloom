import { useEffect, useState } from "react";
import {
  apiRequest,
  getStoredUser,
  isDemoToken,
} from "../../services/api";
import LeaderRequests from "../../components/student/LeaderRequests";

const BROWSE_DEMO_TEAMS = [
  {
    team_id: 1,
    name: "Riyadh Coders",
    opportunity_id: 1,
    opportunity_title: "Riyadh Innovation Hackathon",
    description: "We need a designer and a backend developer.",
    member_count: 3,
    max_members: 4,
    is_open: true,
  },
  {
    team_id: 2,
    name: "Dammam Devs",
    opportunity_id: 9,
    opportunity_title: "Dammam Innovation Hackathon",
    description: "Building a health app together.",
    member_count: 4,
    max_members: 4,
    is_open: true,
  },
  {
    team_id: 3,
    name: "Qassim Makers",
    opportunity_id: 7,
    opportunity_title: "Buraydah Innovation Hackathon",
    description: "A smart farming idea.",
    member_count: 1,
    max_members: 3,
    is_open: true,
  },
];

export default function TeamsPage({
  initialOpportunity,
  isGuest = false,
  onRequireAuth,
}) {
  const activeUser = getStoredUser();

  const [activeSubTab, setActiveSubTab] = useState("browse");
  const [browseTeams, setBrowseTeams] = useState(isGuest ? BROWSE_DEMO_TEAMS : []);
  const [myTeams, setMyTeams] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(!isGuest);
  const [teamsError, setTeamsError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [teammates, setTeammates] = useState([]);
  const [teammatesLoading, setTeammatesLoading] = useState(false);
  const [teammatesError, setTeammatesError] = useState("");

  useEffect(() => {
    if (activeSubTab !== "teammates") return;
    let cancelled = false;
    setTeammates([]);
    setTeammatesError("");
    if (isGuest || isDemoToken()) {
      setTeammatesLoading(false);
      setTeammatesError("Sign in with a student account to find teammates.");
      return;
    }
    setTeammatesLoading(true);
    apiRequest("/students/teams/teammates")
      .then((data) => {
        if (!cancelled) setTeammates(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) setTeammatesError(err.message || "Unable to load teammates.");
      })
      .finally(() => {
        if (!cancelled) setTeammatesLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeSubTab, isGuest, activeUser?.user_id, activeUser?.email]);


  // Create team form state
  const [teamName, setTeamName] = useState("");
  const [opportunityId, setOpportunityId] = useState(initialOpportunity?.id || "");
  const [teamOpportunities, setTeamOpportunities] = useState([]);
  const [opportunitiesLoading, setOpportunitiesLoading] = useState(false);
  const [opportunitiesError, setOpportunitiesError] = useState("");
  const [description, setDescription] = useState("");
  const [maxMembers, setMaxMembers] = useState(4);

  // Join request message modal state
  const [requestingTeamId, setRequestingTeamId] = useState(null);
  const [requestMessage, setRequestMessage] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (initialOpportunity?.id) {
      setOpportunityId(initialOpportunity.id);
    }
  }, [initialOpportunity]);

  const selectedOpportunity = teamOpportunities.find((item) => String(item.id) === String(opportunityId));
  const memberLimit = Math.min(20, selectedOpportunity?.max_team_size ?? 20);

  useEffect(() => {
    if (!showCreateModal || isGuest) return;
    let cancelled = false;
    setOpportunitiesLoading(true);
    setOpportunitiesError("");
    setTeamOpportunities([]);
    apiRequest("/opportunities/")
      .then((data) => {
        if (cancelled) return;
        const eligible = (Array.isArray(data) ? data : []).filter((item) =>
          (item.type === "hackathon" || Number(item.max_team_size) > 1) &&
          (item.max_team_size == null || Number(item.max_team_size) >= 2)
        );
        setTeamOpportunities(eligible);
        setOpportunityId((previous) => eligible.some((item) => String(item.id) === String(previous)) ? previous : "");
      })
      .catch((err) => { if (!cancelled) setOpportunitiesError(err.message || "Unable to load opportunities."); })
      .finally(() => { if (!cancelled) setOpportunitiesLoading(false); });
    return () => { cancelled = true; };
  }, [showCreateModal, isGuest]);

  useEffect(() => {
    setMaxMembers((previous) => Math.max(2, Math.min(Number(previous) || 4, memberLimit)));
  }, [memberLimit]);

  const loadTeamsData = async () => {
    if (isGuest) return;
    setTeamsLoading(true);
    setTeamsError("");
    try {
      const [teamsRes, reqsRes, browseRes] = await Promise.all([
        apiRequest("/students/teams"),
        apiRequest("/students/teams/join-requests"),
        apiRequest("/students/teams/browse"),
      ]);
      setMyTeams(Array.isArray(teamsRes) ? teamsRes : []);
      setJoinRequests(Array.isArray(reqsRes) ? reqsRes : []);
      setBrowseTeams(Array.isArray(browseRes) ? browseRes : []);
    } catch (err) {
      setMyTeams([]);
      setJoinRequests([]);
      setBrowseTeams([]);
      setTeamsError(err.message || "Unable to load teams.");
    } finally {
      setTeamsLoading(false);
    }
  };

  useEffect(() => {
    setMyTeams([]);
    setJoinRequests([]);
    setBrowseTeams(isGuest ? BROWSE_DEMO_TEAMS : []);
    if (!isGuest) loadTeamsData();
  }, [isGuest, activeUser?.email, activeUser?.user_id]);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (isGuest) {
      onRequireAuth?.("create or join a team");
      return;
    }
    if (busy || !selectedOpportunity) return;
    setFeedback({ type: "", text: "" });
    setBusy(true);
    try {
      const res = await apiRequest("/students/teams", {
        method: "POST",
        body: JSON.stringify({
          opportunity_id: Number(opportunityId),
          name: teamName.trim(),
          description: description.trim() || null,
          max_members: Number(maxMembers),
        }),
      });
      setFeedback({ type: "success", text: res.message || "Team created!" });
      setTeamName("");
      setDescription("");
      setShowCreateModal(false);
      await loadTeamsData();
      setActiveSubTab("my-team");
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Unable to create team." });
    } finally {
      setBusy(false);
    }
  };

  const handleSendJoinRequest = async (e) => {
    e.preventDefault();
    if (isGuest || busy || !requestingTeamId) return;
    if (joinRequests.some((request) => String(request.team_id) === String(requestingTeamId))) {
      setFeedback({ type: "error", text: "You have already submitted a request to this team." });
      return;
    }
    setFeedback({ type: "", text: "" });
    setBusy(true);
    try {
      const res = await apiRequest(
        `/students/teams/${requestingTeamId}/join-requests`,
        {
          method: "POST",
          body: JSON.stringify({ message: requestMessage.trim() || null }),
        }
      );
      setFeedback({ type: "success", text: res.message || "Join request sent!" });
      setRequestingTeamId(null);
      setRequestMessage("");
      await loadTeamsData();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Unable to send request." });
    } finally {
      setBusy(false);
    }
  };

  const pendingRequestsCount = joinRequests.filter(
    (r) => r.status === "pending"
  ).length;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Teams</h1>
          <p className="mt-1 text-sm text-slate-500">
            Find teammates for hackathons and group projects
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              onRequireAuth?.("create or join a team");
              return;
            }
            setShowCreateModal((prev) => !prev);
          }}
          className="rounded-md border border-slate-700 bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer"
        >
          + Create team
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab("browse")}
          className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
            activeSubTab === "browse"
              ? "border-slate-700 bg-slate-200 font-semibold text-slate-900"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Browse teams
        </button>

        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              onRequireAuth?.("find teammates");
              return;
            }
            setActiveSubTab("teammates");
          }}
          className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
            activeSubTab === "teammates"
              ? "border-slate-700 bg-slate-200 font-semibold text-slate-900"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Find teammates
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("my-team")}
          className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
            activeSubTab === "my-team"
              ? "border-slate-700 bg-slate-200 font-semibold text-slate-900"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          My team
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("requests")}
          className={`rounded-full border px-3.5 py-1 text-xs font-medium cursor-pointer ${
            activeSubTab === "requests"
              ? "border-slate-700 bg-slate-200 font-semibold text-slate-900"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Join requests ({pendingRequestsCount || joinRequests.length})
        </button>
      </div>

      {feedback.text && (
        <p
          className={`mt-3 text-xs font-medium ${
            feedback.type === "error" ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {teamsError && <p role="alert" className="mt-3 text-sm text-red-600">{teamsError}</p>}
      {teamsLoading && !isGuest && <p className="mt-3 text-sm text-slate-500">Loading teams...</p>}

      {/* Create Team Form Card */}
      {showCreateModal && (
        <form
          onSubmit={handleCreateTeam}
          className="mt-5 rounded-xl border border-slate-300 bg-white p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Create a team</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Team name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g., Eastern Builders"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Hackathon / Opportunity
              </label>
              <select
                required
                disabled={opportunitiesLoading || !!opportunitiesError}
                value={opportunityId}
                onChange={(e) => setOpportunityId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
              >
                <option value="">{opportunitiesLoading ? "Loading opportunities..." : "Select an opportunity"}</option>
                {teamOpportunities.map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </select>
              {opportunitiesError && <p role="alert" className="mt-1 text-xs text-red-600">{opportunitiesError}</p>}
              {!opportunitiesLoading && !opportunitiesError && teamOpportunities.length === 0 && (
                <p className="mt-1 text-xs text-slate-500">No eligible opportunities available.</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Max members
              </label>
              <input
                type="number"
                required
                min={2}
                max={memberLimit}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              Description & roles needed
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you building and which roles are you looking for?"
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy || !selectedOpportunity || opportunitiesLoading}
              className="disabled:opacity-40 rounded-md border border-slate-700 bg-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer"
            >
              Save team
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Join Request Message Form */}
      {requestingTeamId && (
        <form
          onSubmit={handleSendJoinRequest}
          className="mt-5 rounded-xl border border-slate-300 bg-white p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-900">
            Send Join Request
          </h2>
          <input
            type="text"
            maxLength={500}
            value={requestMessage}
            onChange={(e) => setRequestMessage(e.target.value)}
            placeholder="Share your skills or role (e.g., I can help with React and UI design)..."
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:bg-white focus:outline-none"
          />
          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy || teamsLoading || !!teamsError}
              className="disabled:opacity-40 rounded-md border border-slate-700 bg-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer"
            >
              Send request
            </button>
            <button
              type="button"
              onClick={() => setRequestingTeamId(null)}
              className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Sub-tab 1: Browse Teams */}
      {activeSubTab === "browse" && (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {!teamsLoading && !teamsError && browseTeams.length === 0 && (
            <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500 md:col-span-3">
              No open teams yet. Be the first: click{" "}
              <span className="font-semibold text-slate-800">+ Create team</span>.
            </div>
          )}
          {browseTeams.map((team) => {
            const count = team.member_count ?? 1;
            const isFull = count >= team.max_members;
            const existingRequest = joinRequests.find((request) => String(request.team_id) === String(team.team_id));
            return (
              <article
                key={team.team_id}
                className="flex flex-col justify-between rounded-xl border border-slate-300 bg-white p-5"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {team.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {team.opportunity_title || "Hackathon"}
                  </p>
                  <p className="mt-3 text-sm text-slate-700">
                    {team.description || "Looking for teammates."}
                  </p>

                  <div className="mt-4">
                    <span className="inline-block rounded-full border border-slate-400 px-3 py-0.5 text-xs text-slate-800">
                      {count} of {team.max_members} members
                      {isFull ? " · Full" : ""}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    disabled={busy || teamsLoading || !!teamsError || isFull || !team.is_open || !!existingRequest}
                    onClick={() => {
                      if (isGuest) {
                        onRequireAuth?.("create or join a team");
                        return;
                      }
                      setRequestingTeamId(team.team_id);
                    }}
                    className="rounded-md border border-slate-700 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    {existingRequest ? (existingRequest.status === "pending" ? "Request pending" : `Request ${existingRequest.status}`) : isFull ? "Team full" : "Request to join"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Students looking for a team */}
      {activeSubTab === "teammates" && (
        <div className="mt-6">
          <h2 className="text-base font-bold text-slate-900">Students looking for a team</h2>
          <p className="mt-1 text-xs text-slate-500">
            Students who enabled Looking for a team in their profile.
          </p>
          {teammatesLoading ? (
            <p className="mt-4 text-sm text-slate-500">Loading teammates...</p>
          ) : teammatesError ? (
            <p role="alert" className="mt-4 text-sm text-red-600">{teammatesError}</p>
          ) : teammates.length === 0 ? (
            <div className="mt-4 rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No students are looking for a team right now.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
              {teammates.map((student) => (
                <article key={student.user_id} className="rounded-xl border border-slate-300 bg-white p-5 break-words">
                  <h3 className="text-sm font-bold text-slate-900">{student.full_name}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {[student.major, student.university, student.city].filter(Boolean).join(" · ")}
                  </p>
                  {student.bio && <p className="mt-3 text-sm text-slate-700">{student.bio}</p>}
                  <h4 className="mt-4 text-xs font-semibold text-slate-800">Skills</h4>
                  <p className="mt-1 text-xs text-slate-600">{student.skills?.join(", ") || "Not specified"}</p>
                  <h4 className="mt-3 text-xs font-semibold text-slate-800">Interests</h4>
                  <p className="mt-1 text-xs text-slate-600">{student.interests?.join(", ") || "Not specified"}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: My Team */}
      {activeSubTab === "my-team" && (
        <div className="mt-6">
          {myTeams.length === 0 ? (
            <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              You haven't joined or created a team yet. Use{" "}
              <span className="font-semibold text-slate-800">+ Create team</span>{" "}
              or request to join one from Browse teams.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {myTeams.map((team) => (
                <article
                  key={team.team_id}
                  className="rounded-xl border border-slate-300 bg-white p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {team.name}
                    </h3>
                    <span className="rounded-full border border-slate-400 px-2.5 py-0.5 text-xs capitalize text-slate-800">
                      {team.role || "member"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {team.opportunity_title} · Max {team.max_members} members
                  </p>
                  {team.description && (
                    <p className="mt-3 text-sm text-slate-700">
                      {team.description}
                    </p>
                  )}
                  {team.member_count != null && (
                    <p className="mt-2 text-xs text-slate-600">
                      {team.member_count} of {team.max_members} members
                    </p>
                  )}
                  {team.role === "leader" && !isDemoToken() && (
                    <LeaderRequests teamId={team.team_id} onChanged={loadTeamsData} />
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 3: Join Requests */}
      {activeSubTab === "requests" && (
        <div className="mt-6 space-y-3">
          {joinRequests.length === 0 ? (
            <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No team join requests yet.
            </div>
          ) : (
            joinRequests.map((req) => (
              <div
                key={req.request_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {req.team_name || `Team #${req.team_id}`}
                  </p>
                  {req.message && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      “{req.message}”
                    </p>
                  )}
                </div>
                <span className="rounded-full border border-slate-400 px-3 py-0.5 text-xs capitalize text-slate-800">
                  {req.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
}