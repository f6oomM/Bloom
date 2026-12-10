const NAV_ITEMS = [
  { id: "opportunities", label: "Opportunities" },
  { id: "applications", label: "My Applications" },
  { id: "calendar", label: "Calendar" },
  { id: "teams", label: "Teams" },
  { id: "notifications", label: "Notifications" },
  { id: "profile", label: "Profile" },
];

export default function StudentNavbar({
  activeTab,
  isGuest = false,
  onNavigate,
  onOpenAuth,
  studentName,
  unreadCount = 0,
  onLogout,
}) {
  const navItems = [
    { key: "opportunities", label: "Opportunities" },
    { key: "applications", label: "My Applications" },
    { key: "calendar", label: "Calendar" },
    { key: "teams", label: "Teams" },
    { key: "notifications", label: "Notifications", badge: unreadCount },
    { key: "profile", label: "Profile" },
  ];

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
        <div className="flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={() => onNavigate("opportunities")}
            className="text-xl font-extrabold tracking-tight text-slate-900 cursor-pointer"
          >
            Bloom
          </button>

          <nav className="flex flex-wrap items-center gap-5 text-sm">
            {navItems.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  className={`inline-flex items-center gap-1.5 pb-1 transition cursor-pointer ${
                    isActive
                      ? "border-b-2 border-slate-900 font-semibold text-slate-900"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-800 px-1.5 text-[11px] font-semibold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {isGuest ? (
            <>
              <span className="rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                Guest
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-full bg-emerald-700 px-3.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                Log in / Sign up
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate("profile")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <span>{studentName || "Student"}</span>
                <span className="text-[10px] text-slate-500">▾</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="rounded-full border border-slate-300 bg-white px-3.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Log out
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}