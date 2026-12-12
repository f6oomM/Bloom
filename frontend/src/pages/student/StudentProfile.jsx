import { useEffect, useState } from "react";
import {
  accountRequest,
  assertActiveSession,
  imageSrc,
  uploadImage,
} from "../../services/api";

const EMPTY_PROFILE = {
  full_name: "",
  university: "",
  major: "",
  year_level: "",
  city: "",
  bio: "",
  github_url: "",
  linkedin_url: "",
  photo_url: "",
  looking_for_team: false,
};

export default function StudentProfile({ studentUser, onProfileUpdated }) {
  const activeUser = studentUser;
  const [form, setForm] = useState({ ...EMPTY_PROFILE });
  const [interests, setInterests] = useState([]);
  const [skills, setSkills] = useState([]);
  const [profileReady, setProfileReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [newInterest, setNewInterest] = useState("");
  const [addingInterest, setAddingInterest] = useState(false);

  const [newSkill, setNewSkill] = useState("");
  const [addingSkill, setAddingSkill] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    let active = true;
    setProfileReady(false);
    setLoadError("");
    accountRequest(activeUser, "/students/me/profile")
      .then(data => {
        if (!active) return;
        if (data.user_id !== activeUser.user_id) throw new Error("Profile identity does not match your account.");
        setForm({
          full_name: data.full_name || "", university: data.university || "",
          major: data.major || "", year_level: data.year_level ?? "",
          city: data.city || "", bio: data.bio || "", github_url: data.github_url || "",
          linkedin_url: data.linkedin_url || "", photo_url: data.photo_url || "",
          looking_for_team: Boolean(data.looking_for_team),
        });
        setSkills(Array.isArray(data.skills) ? data.skills : []);
        setInterests(Array.isArray(data.interests) ? data.interests : []);
        setProfileReady(true);
        if (data.full_name) onProfileUpdated?.(data.full_name);
      })
      .catch(err => { if (active) setLoadError(err.message); });
    return () => { active = false; };
  }, [activeUser, reloadCount]);

  const [photoBusy, setPhotoBusy] = useState(false);

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFeedback({ type: "", text: "" });
    setPhotoBusy(true);
    try {
      const token = assertActiveSession(activeUser);
      const url = await uploadImage(file, token);
      assertActiveSession(activeUser);
      setForm(prev => ({ ...prev, photo_url: url }));
      setFeedback({ type: "success", text: "Photo selected. Click Save changes to keep it." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddInterest = (e) => {
    e.preventDefault();
    const trimmed = newInterest.trim();
    if (trimmed && !interests.includes(trimmed)) {
      const next = [...interests, trimmed];
      setInterests(next);

    }
    setNewInterest("");
    setAddingInterest(false);
  };

  const handleRemoveInterest = (tag) => {
    const next = interests.filter((i) => i !== tag);
    setInterests(next);

  };

  const handleAddSkill = (e) => {
    e.preventDefault();
    const trimmed = newSkill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      const next = [...skills, trimmed];
      setSkills(next);

    }
    setNewSkill("");
    setAddingSkill(false);
  };

  const handleRemoveSkill = (tag) => {
    const next = skills.filter((s) => s !== tag);
    setSkills(next);

  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!profileReady || saving || photoBusy) return;
    setSaving(true);
    setFeedback({ type: "", text: "" });

    const payload = {
      full_name: form.full_name.trim(),
      university: form.university.trim() || null,
      major: form.major.trim() || null,
      year_level:
        form.year_level === "" || form.year_level === null
          ? null
          : Number(form.year_level),
      city: form.city.trim() || null,
      bio: form.bio.trim() || null,
      github_url: form.github_url.trim() || null,
      linkedin_url: form.linkedin_url.trim() || null,
      photo_url: form.photo_url || null,
      looking_for_team: Boolean(form.looking_for_team),
    };

    try {
      const res = await accountRequest(activeUser, "/students/me/profile", {
        method: "PUT", body: JSON.stringify(payload),
      });
      await accountRequest(activeUser, "/students/me/skills", {
        method: "PUT", body: JSON.stringify({ names: skills }),
      });
      await accountRequest(activeUser, "/students/me/interests", {
        method: "PUT", body: JSON.stringify({ names: interests }),
      });
      if (res.full_name) onProfileUpdated?.(res.full_name);
      setFeedback({
        type: "success",
        text: res.message || "Profile saved successfully.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (!profileReady) return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
      {loadError ? <><p role="alert" className="mt-4 text-red-600">{loadError}</p><button type="button" className="mt-3 underline" onClick={() => setReloadCount(n => n + 1)}>Retry loading profile</button></> : <p className="mt-4" role="status">Loading your profile...</p>}
    </main>
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
      <p className="mt-1 text-sm text-slate-500">
        Used for applications and for finding teammates
      </p>

      <form
        onSubmit={handleSave}
        className="mt-7 grid grid-cols-1 gap-8 md:grid-cols-12"
      >
        {/* Left Column: Photo Circle + Looking for a team */}
        <aside className="md:col-span-3 flex flex-col items-start">
          {form.photo_url ? (
            <img
              src={imageSrc(form.photo_url)}
              alt="Profile"
              className="h-36 w-36 rounded-full border border-slate-300 object-cover"
            />
          ) : (
            <div className="flex h-36 w-36 items-center justify-center rounded-full border border-slate-300 bg-slate-200 text-4xl font-semibold text-slate-600">
              {(form.full_name || "?").trim().charAt(0).toUpperCase()}
            </div>
          )}

          <label className="mt-3 inline-block cursor-pointer rounded-md border border-slate-400 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100">
            {photoBusy ? "Uploading..." : form.photo_url ? "Change photo" : "Add photo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePhotoChange}
              disabled={photoBusy}
              className="hidden"
            />
          </label>
          {form.photo_url && (
            <button
              type="button"
              onClick={() => handleFieldChange("photo_url", "")}
              className="mt-1 text-xs text-slate-500 underline cursor-pointer"
            >
              Remove photo
            </button>
          )}

          <label className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.looking_for_team}
              onChange={(e) =>
                handleFieldChange("looking_for_team", e.target.checked)
              }
              className="h-4 w-4 rounded border-slate-400 text-slate-900 focus:ring-0"
            />
            <span>Looking for a team</span>
          </label>
        </aside>

        {/* Right Column: Profile Fields & Tags */}
        <section className="md:col-span-9 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Full name
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => handleFieldChange("full_name", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                University
              </label>
              <input
                type="text"
                value={form.university}
                onChange={(e) => handleFieldChange("university", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Major
              </label>
              <input
                type="text"
                value={form.major}
                onChange={(e) => handleFieldChange("major", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Year of study
              </label>
              <input
                type="number"
                min={1}
                max={10}
                placeholder="e.g., 3"
                value={form.year_level}
                onChange={(e) =>
                  handleFieldChange("year_level", e.target.value)
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                City
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => handleFieldChange("city", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Bio
            </label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => handleFieldChange("bio", e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                GitHub
              </label>
              <input
                type="text"
                value={form.github_url}
                onChange={(e) => handleFieldChange("github_url", e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                LinkedIn
              </label>
              <input
                type="text"
                value={form.linkedin_url}
                onChange={(e) =>
                  handleFieldChange("linkedin_url", e.target.value)
                }
                placeholder="https://linkedin.com/in/..."
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Interests & Skills Boxes */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-300 bg-white p-3.5">
              <p className="text-xs font-bold text-slate-800 mb-2">Interests</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {interests.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-400 px-2.5 py-0.5 text-xs text-slate-800"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveInterest(tag)}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}

                {addingInterest ? (
                  <span className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={newInterest}
                      onChange={(e) => setNewInterest(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleAddInterest(e);
                      }}
                      placeholder="Add interest"
                      className="w-28 rounded-full border border-slate-400 px-2.5 py-0.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddInterest}
                      className="rounded-full border border-slate-600 px-2 py-0.5 text-xs font-semibold cursor-pointer"
                    >
                      OK
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingInterest(true)}
                    className="rounded-full border border-slate-400 px-2.5 py-0.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    + Add
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-300 bg-white p-3.5">
              <p className="text-xs font-bold text-slate-800 mb-2">Skills</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {skills.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-400 px-2.5 py-0.5 text-xs text-slate-800"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(tag)}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}

                {addingSkill ? (
                  <span className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleAddSkill(e);
                      }}
                      placeholder="Add skill"
                      className="w-24 rounded-full border border-slate-400 px-2.5 py-0.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="rounded-full border border-slate-600 px-2 py-0.5 text-xs font-semibold cursor-pointer"
                    >
                      OK
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingSkill(true)}
                    className="rounded-full border border-slate-400 px-2.5 py-0.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    + Add
                  </button>
                )}
              </div>
            </div>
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

          <div className="pt-1">
            <button
              type="submit"
              disabled={saving || photoBusy}
              className="rounded-md border border-slate-700 bg-slate-200 px-5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-300 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </section>
      </form>
    </main>
  );
}