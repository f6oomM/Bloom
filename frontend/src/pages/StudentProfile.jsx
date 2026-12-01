import { useState } from "react";

const INITIAL_PROFILE = {
  fullName: "Noura Al-Harbi",
  major: "Computer Science",
  academicYear: "Junior (Year 3)",
  university: "King Fahd University",
  bio: "Building full-stack web apps and interested in AI, hackathons, and software engineering internships.",
  skills: ["React", "Tailwind CSS", "Python", "Git"],
  interests: ["Hackathons", "Internships", "AI & ML", "Workshops"],
  lookingForTeam: true,
};

export default function StudentProfile() {
  const [profile, setProfile] = useState(INITIAL_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [newSkill, setNewSkill] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  const handleToggleTeamStatus = () => {
    setProfile((prev) => ({ ...prev, lookingForTeam: !prev.lookingForTeam }));
  };

  const handleAddSkill = (e) => {
    e.preventDefault();
    const trimmed = newSkill.trim();
    if (!trimmed || profile.skills.includes(trimmed)) return;
    setProfile((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    setNewSkill("");
  };

  const handleRemoveSkill = (skillToRemove) => {
    setProfile((prev) => ({
      ...prev,
      skills: prev.skills.filter((skill) => skill !== skillToRemove),
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    setIsEditing(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Top Header Card */}
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xl font-bold shrink-0">
              {profile.fullName
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {profile.fullName}
              </h1>
              <p className="text-sm text-slate-600">
                {profile.major} • {profile.academicYear}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {profile.university}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer self-start sm:self-auto"
          >
            {isEditing ? "Cancel" : "Edit Profile"}
          </button>
        </div>

        {savedNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
            Profile changes saved locally!
          </div>
        )}

        {/* Hackathon Teammate Status Card */}
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Hackathon Team Availability
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {profile.lookingForTeam
                ? "Visible to students looking for teammates."
                : "Hidden from teammate discovery right now."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleTeamStatus}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition cursor-pointer ${
              profile.lookingForTeam
                ? "bg-indigo-600 text-white hover:bg-indigo-700"
                : "bg-slate-200 text-slate-700 hover:bg-slate-300"
            }`}
          >
            {profile.lookingForTeam ? "Looking for Team" : "Not Looking"}
          </button>
        </div>

        {/* About & Editable Details */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-5"
        >
          <h2 className="text-lg font-semibold text-slate-900">About</h2>

          {isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="fullName"
                  value={profile.fullName}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Major
                </label>
                <input
                  type="text"
                  name="major"
                  value={profile.major}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Academic Year
                </label>
                <input
                  type="text"
                  name="academicYear"
                  value={profile.academicYear}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  University
                </label>
                <input
                  type="text"
                  name="university"
                  value={profile.university}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Bio
                </label>
                <textarea
                  rows={3}
                  name="bio"
                  value={profile.bio}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-slate-700">
              {profile.bio}
            </p>
          )}

          {/* Skills Section */}
          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Skills
            </h3>
            <div className="flex flex-wrap gap-2 mb-3">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700"
                >
                  {skill}
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      className="text-indigo-500 hover:text-indigo-900 font-bold cursor-pointer"
                      aria-label={`Remove ${skill}`}
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>

            {isEditing && (
              <div className="flex gap-2 max-w-sm">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Add a skill (e.g., Figma)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          {/* Interests Section */}
          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Interests
            </h3>
            <div className="flex flex-wrap gap-2">
              {profile.interests.map((interest) => (
                <span
                  key={interest}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>

          {isEditing && (
            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}