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

  useEffect(() => {
    let active = true;
    async function loadNotifications() {
      setLoading(true);
      const user = getStoredUser();
      const savedAccount = getAccountData(user);
      const hasSaved = Array.isArray(savedAccount.notifications);
      const fallbackNotifs = hasSaved
        ? savedAccount.notifications
        : isBuiltInDemoStudent(user)
        ? DEMO_NOTIFICATIONS
        : [];

      if (isDemoToken()) {
        if (active) {
          setNotifications(fallbackNotifs);
          setLoading(false);
        }
        return;
      }

      try {
        const data = await apiRequest("/students/notifications");
        if (active) {
          const readIds = new Set(
            (savedAccount.notifications || [])
              .filter((n) => n.is_read)
              .map((n) => n.notification_id)
          );
          const merged = data.map((item) =>
            readIds.has(item.notification_id)
              ? { ...item, is_read: true }
              : item
          );
          setNotifications(merged);
          saveAccountData({ notifications: merged }, user);
        }
      } catch {
        if (active) {
          setNotifications(fallbackNotifs);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadNotifications();
    return () => {
      active = false;
    };
  }, [activeUser?.email, activeUser?.user_id]);

  useEffect(() => {
    const unread = notifications.filter((n) => !n.is_read).length;
    onUnreadChange?.(unread);
  }, [notifications, onUnreadChange]);

  const handleMarkAsRead = async (notificationId) => {
    setNotifications((prev) => {
      const next = prev.map((item) =>
        item.notification_id === notificationId
          ? { ...item, is_read: true }
          : item
      );
      saveAccountData({ notifications: next }, getStoredUser());
      return next;
    });

    if (isDemoToken()) return;
    try {
      await apiRequest(`/students/notifications/${notificationId}/read`, {
        method: "PATCH",
      });
    } catch {
      // Keep UI state updated even if offline
    }
  };

  const handleMarkAllAsRead = async () => {
    const unreadItems = notifications.filter((n) => !n.is_read);
    setNotifications((prev) => {
      const next = prev.map((item) => ({ ...item, is_read: true }));
      saveAccountData({ notifications: next }, getStoredUser());
      return next;
    });

    if (isDemoToken()) return;
    await Promise.allSettled(
      unreadItems.map((n) =>
        apiRequest(`/students/notifications/${n.notification_id}/read`, {
          method: "PATCH",
        })
      )
    );
  };

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
      <p className="mt-1 text-sm text-slate-500">
        Alerts about your applications, saved events and teams
      </p>

      <div className="mt-6 space-y-3.5">
        {loading ? (
          <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-xl border border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No notifications yet.
          </div>
        ) : (
          notifications.map((item) => {
            const isUnread = !item.is_read;
            return (
              <article
                key={item.notification_id}
                onClick={() => isUnread && handleMarkAsRead(item.notification_id)}
                className={`rounded-xl border border-slate-300 px-5 py-4 transition ${
                  isUnread
                    ? "bg-slate-100/90 cursor-pointer hover:bg-slate-100"
                    : "bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {TYPE_TITLES[item.type] || "Notification"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-700">
                      {item.message}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">
                    {formatRelativeTime(item.created_at, item.time_label)}
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>

      {notifications.length > 0 && (
        <div className="mt-5">
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            className="rounded-md border border-slate-700 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
          >
            Mark all as read
          </button>
        </div>
      )}
    </main>
  );
}