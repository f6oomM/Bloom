import { useEffect, useState } from "react";
import {
  apiRequest,
  getAccountData,
  getStoredUser,
  isBuiltInDemoStudent,
  isDemoToken,
  saveAccountData,
} from "../../services/api";

const TYPE_TITLES = {
  application_update: "Application update",
  event_reminder: "Event reminder",
  team_request: "Team request",
  team_update: "Team update",
  approval_update: "Approval update",
};

const DEMO_NOTIFICATIONS = [
  {
    notification_id: 1,
    type: "application_update",
    message: "Your application to Software Internship in Dammam was accepted.",
    is_read: false,
    time_label: "2 hours ago",
  },
  {
    notification_id: 2,
    type: "event_reminder",
    message: "Riyadh Innovation Hackathon starts tomorrow.",
    is_read: false,
    time_label: "Yesterday",
  },
  {
    notification_id: 3,
    type: "team_request",
    message: "A student asked to join your team Riyadh Coders.",
    is_read: true,
    time_label: "2 days ago",
  },
  {
    notification_id: 4,
    type: "team_update",
    message: "Your request to join Dammam Devs was accepted.",
    is_read: true,
    time_label: "3 days ago",
  },
];

function formatRelativeTime(createdAt, fallbackLabel) {
  if (fallbackLabel) return fallbackLabel;
  if (!createdAt) return "Recently";
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours} hours ago`;
  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? "Yesterday" : `${diffDays} days ago`;
}

export default function NotificationsPage({ onUnreadChange }) {
  const activeUser = getStoredUser();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadNotifications() {
      setLoading(true);
      setLoaded(false);
      setError("");
      try {
        const user = getStoredUser();
        let data;
        if (isDemoToken()) {
          const saved = getAccountData(user).notifications;
          data = Array.isArray(saved) ? saved : isBuiltInDemoStudent(user) ? DEMO_NOTIFICATIONS : [];
        } else {
          // For a real account, the server is the source of truth for read status.
          data = await apiRequest("/students/notifications");
        }
        if (active) {
          setNotifications(data);
          setLoaded(true);
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load notifications.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadNotifications();
    return () => { active = false; };
  }, [activeUser?.email, activeUser?.user_id]);

  // Keep due reminders visible while the notification page itself is open.
  useEffect(() => {
    if (busy || !loaded || isDemoToken()) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const data = await apiRequest("/students/notifications");
        if (active) setNotifications(data);
      } catch { /* Keep the last successful list. */ }
    }, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [busy, loaded, activeUser?.email, activeUser?.user_id]);

  const unread = notifications.filter((n) => !n.is_read).length;
  useEffect(() => {
    if (loaded) onUnreadChange?.(unread);
  }, [loaded, unread, onUnreadChange]);

  const markAsRead = async (items) => {
    if (busy || items.length === 0) return;
    setBusy(true);
    setError("");
    try {
      let readIds;
      if (isDemoToken()) {
        readIds = new Set(items.map((n) => n.notification_id));
      } else {
        const results = await Promise.allSettled(items.map((n) =>
          apiRequest(`/students/notifications/${n.notification_id}/read`, { method: "PATCH" })
        ));
        readIds = new Set(items.filter((_, i) => results[i].status === "fulfilled").map((n) => n.notification_id));
        const failure = results.find((r) => r.status === "rejected");
        if (failure) setError(failure.reason?.message || "Some notifications could not be marked as read. Please try again.");
      }
      const next = notifications.map((n) => readIds.has(n.notification_id) ? { ...n, is_read: true } : n);
      setNotifications(next);
      if (isDemoToken()) saveAccountData({ notifications: next }, getStoredUser());
    } catch (err) {
      setError(err.message || "Unable to mark notifications as read.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
      <p className="mt-1 text-sm text-slate-500">
        Alerts about your applications, saved events and teams
      </p>
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 space-y-3.5">
        {loading ? (
          <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Loading notifications...
          </div>
        ) : loaded && notifications.length === 0 ? (
          <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No notifications yet.
          </div>
        ) : (
          notifications.map((item) => {
            const isUnread = !item.is_read;
            return (
              <article key={item.notification_id}
                className={`rounded-xl border border-slate-300 bg-white px-5 py-4 transition ${isUnread ? "border-l-4 border-l-[#69439d]" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-bold text-slate-900">
                      {TYPE_TITLES[item.type] || "Notification"}
                    </h2>
                    <p className={`mt-1 text-sm text-slate-700 ${isUnread ? "font-semibold" : ""}`}>
                      {item.message}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      {formatRelativeTime(item.created_at, item.time_label)} · {isUnread ? "Unread" : "Read"}
                    </p>
                  </div>
                  {isUnread && (
                    <button type="button" disabled={busy}
                      onClick={() => markAsRead([item])}
                      className="rounded-lg border border-[#69439d] px-3 py-1.5 text-xs font-medium text-[#69439d] hover:bg-purple-50 disabled:opacity-50">
                      Mark as read
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {unread > 0 && (
        <div className="mt-5">
          <button type="button" disabled={busy}
            onClick={() => markAsRead(notifications.filter((n) => !n.is_read))}
            className="rounded-md border border-slate-700 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer disabled:opacity-50">
            Mark all as read
          </button>
        </div>
      )}
    </main>
  );
}
