import { useEffect, useState } from "react";
import {
  apiRequest,
  getAccountData,
  getStoredUser,
  isBuiltInDemoStudent,
  isDemoToken,
  saveAccountData,
} from "../../services/api";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DEMO_EVENTS = [
  {
    event_id: 1,
    opportunity_id: 1,
    title: "Riyadh Innovation Hackathon",
    pill_label: "Hackathon",
    start_date: "2026-12-10T09:00:00",
    city: "Riyadh",
    remind_at: "2026-12-09T09:00:00",
  },
  {
    event_id: 2,
    opportunity_id: 4,
    title: "Web Development Workshop",
    pill_label: "Workshop",
    start_date: "2026-12-15T09:00:00",
    city: "Makkah",
    remind_at: null,
  },
  {
    event_id: 3,
    opportunity_id: 3,
    title: "Volunteering Day",
    pill_label: "Volunteer",
    start_date: "2026-12-20T09:00:00",
    city: "Abha",
    remind_at: null,
  },
];

function buildMonthCells(year, monthIndex) {
  const firstDayOfMonth = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push({ day: null, key: `empty-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      day,
      key: `${year}-${monthIndex + 1}-${day}`,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, key: `trail-${cells.length}` });
  }
  return cells;
}

function formatShortDate(dateStr) {
  if (!dateStr) return "Date TBA";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function derivePillLabel(title, type) {
  const labels = { hackathon: "Hackathon", workshop: "Workshop", volunteer: "Volunteer",
    seminar: "Seminar", internship: "Internship", coop: "Co-op" };
  if (labels[type]) return labels[type];
  const lower = (title || "").toLowerCase();
  if (lower.includes("hackathon")) return "Hackathon";
  if (lower.includes("workshop")) return "Workshop";
  if (lower.includes("volunteer")) return "Volunteer";
  if (lower.includes("seminar")) return "Seminar";
  if (lower.includes("internship")) return "Internship";
  if (lower.includes("co-op")) return "Co-op";
  return title?.split(" ")[0] || "Event";
}

export default function CalendarPage() {
  const activeUser = getStoredUser();
  const [events, setEvents] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [reminderValue, setReminderValue] = useState("");
  const [busy, setBusy] = useState(false);
  const demo = isDemoToken();

  useEffect(() => {
    let active = true;
    async function loadCalendar() {
      setLoading(true);
      const user = getStoredUser();
      const savedAccount = getAccountData(user);
      const hasSavedEvents = Array.isArray(savedAccount.calendarEvents);
      const fallbackEvents = hasSavedEvents
        ? savedAccount.calendarEvents
        : isBuiltInDemoStudent(user)
        ? DEMO_EVENTS
        : [];

      if (isDemoToken()) {
        if (active) {
          setEvents(
            fallbackEvents.map((ev) => ({
              ...ev,
              pill_label: ev.pill_label || derivePillLabel(ev.title),
            }))
          );
          setLoading(false);
        }
        return;
      }

      try {
        const data = await apiRequest("/students/calendar");
        if (active) {
          setEvents(data.map((ev) => ({ ...ev, pill_label: derivePillLabel(ev.title, ev.type) })));
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load calendar.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCalendar();
    return () => {
      active = false;
    };
  }, [activeUser?.email, activeUser?.user_id]);

  const handleRemoveEvent = async (eventId) => {
    if (!isDemoToken()) {
      try {
        await apiRequest(`/students/calendar/${eventId}`, {
          method: "DELETE",
        });
      } catch (err) {
        setError(err.message);
        return;
      }
    }
    setEvents((prev) => {
      const next = prev.filter((e) => e.event_id !== eventId);
      if (demo) saveAccountData({ calendarEvents: next }, getStoredUser());
      return next;
    });
  };

  const openReminder = (ev) => {
    const date = ev.remind_at ? new Date(ev.remind_at) : null;
    setReminderValue(date ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
    setEditingId(ev.event_id);
    setError("");
  };

  const updateReminder = async (eventId, clear = false) => {
    if (!clear && !reminderValue) { setError("Choose a reminder date and time."); return; }
    setBusy(true);
    setError("");
    try {
      const data = await apiRequest(`/students/calendar/${eventId}/reminder`, {
        method: "PATCH",
        body: JSON.stringify({ remind_at: clear ? null : new Date(reminderValue).toISOString() }),
      });
      setEvents(prev => prev.map(ev => ev.event_id === eventId ? { ...ev, remind_at: data.remind_at } : ev));
      setEditingId(null);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const year = currentDate.getFullYear();
  const monthIndex = currentDate.getMonth();
  const monthLabel = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const cells = buildMonthCells(year, monthIndex);

  const eventsByDay = {};
  for (const ev of events) {
    if (!ev.start_date) continue;
    const d = new Date(ev.start_date);
    if (d.getFullYear() === year && d.getMonth() === monthIndex) {
      const dayNum = d.getDate();
      if (!eventsByDay[dayNum]) eventsByDay[dayNum] = [];
      eventsByDay[dayNum].push(ev);
    }
  }

  const prevMonth = () =>
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const nextMonth = () =>
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My Calendar</h1>
      <p className="mt-1 text-sm text-slate-500">Events you saved</p>

      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Grid */}
        <section className="lg:col-span-8">
          <div className="mb-3 flex items-center justify-between px-1">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded px-2 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              ‹
            </button>
            <h2 className="text-sm font-bold text-slate-900">{monthLabel}</h2>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded px-2 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              ›
            </button>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
            <div className="grid grid-cols-7 border-b border-slate-300 bg-slate-50 text-center text-xs font-semibold text-slate-700">
              {WEEKDAYS.map((dayName) => (
                <div key={dayName} className="py-2">
                  {dayName}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
              {cells.map((cell) => {
                const dayEvents = cell.day ? eventsByDay[cell.day] || [] : [];
                return (
                  <div
                    key={cell.key}
                    className={`min-h-24 p-2 text-left ${
                      cell.day ? "bg-white" : "bg-slate-50/50"
                    }`}
                  >
                    {cell.day && (
                      <>
                        <span className="text-xs text-slate-700">
                          {cell.day}
                        </span>
                        <div className="mt-1.5 space-y-1">
                          {dayEvents.map((ev) => (
                            <div
                              key={ev.event_id}
                              className="truncate rounded-full border border-slate-400 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-800"
                              title={ev.title}
                            >
                              {ev.pill_label}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Upcoming Sidebar */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-300 bg-white p-5 self-start">
          <h2 className="text-base font-bold text-slate-900">Upcoming</h2>

          {loading ? (
            <p className="mt-3 text-xs text-slate-500">Loading events...</p>
          ) : events.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No saved events yet. Save an opportunity to see it here.
            </p>
          ) : (
            <div className="mt-3.5 space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.event_id}
                  className="rounded-lg border border-slate-300 bg-white p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900">
                      {ev.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleRemoveEvent(ev.event_id)}
                      className="text-[11px] text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remove from calendar"
                    >
                      ✕
                    </button>
                  </div>

                  <p className="mt-1 text-xs text-slate-600">
                    {formatShortDate(ev.start_date)}
                    {ev.city ? ` · ${ev.city}` : ""}
                  </p>

                  {ev.remind_at && (
                    <p className="mt-1.5 text-[11px] text-slate-700">
                      ⏰ Reminder: {new Date(ev.remind_at).toLocaleString("en-US")}
                    </p>
                  )}
                  {!demo && (editingId === ev.event_id ? (
                    <div className="mt-2 space-y-2">
                      <label className="block text-xs font-medium text-slate-700" htmlFor={`reminder-${ev.event_id}`}>Reminder date and time</label>
                      <input id={`reminder-${ev.event_id}`} type="datetime-local" lang="en-US" value={reminderValue}
                        onChange={e => setReminderValue(e.target.value)} className="w-full rounded border border-slate-300 p-1 text-xs" />
                      <div className="flex flex-wrap gap-2 text-xs">
                        <button type="button" disabled={busy} onClick={() => updateReminder(ev.event_id)} className="rounded border px-2 py-1 cursor-pointer">Save reminder</button>
                        <button type="button" disabled={busy} onClick={() => setEditingId(null)} className="rounded border px-2 py-1 cursor-pointer">Cancel</button>
                        {ev.remind_at && <button type="button" disabled={busy} onClick={() => updateReminder(ev.event_id, true)} className="text-red-600 cursor-pointer">Remove reminder</button>}
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => openReminder(ev)} className="mt-2 text-xs font-semibold text-slate-700 underline cursor-pointer">
                      {ev.remind_at ? "Edit reminder" : "Set reminder"}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}