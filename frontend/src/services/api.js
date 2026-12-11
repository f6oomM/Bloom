const API_BASE = import.meta.env?.VITE_API_URL || "/api";
const REGISTERED_STUDENTS_KEY = "bloom_registered_students";

export function getToken() {
  return sessionStorage.getItem("bloom_token");
}

export function isDemoToken(token = getToken()) {
  return !token || token === "demo-token";
}

export function isBuiltInDemoStudent(user = getStoredUser()) {
  return user?.email?.trim().toLowerCase() === "faisal.alotaibi@bloom.test";
}

export function setAuthSession({
  access_token,
  user_id,
  email,
  role,
  full_name,
  university,
}) {
  if (typeof access_token !== "string" || !access_token.trim() || isDemoToken(access_token) ||
      !Number.isInteger(user_id) || !email || !["student", "organization", "admin"].includes(role)) {
    throw new Error("Invalid authentication response. Please log in again.");
  }
  if (getToken() !== access_token || getStoredUser()?.user_id !== user_id) clearAuthSession();
  sessionStorage.setItem("bloom_token", access_token);
  sessionStorage.setItem(
    "bloom_user",
    JSON.stringify({ user_id, email, role, full_name, university })
  );
}

export function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem("bloom_user") || "null");
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  sessionStorage.removeItem("bloom_token");
  sessionStorage.removeItem("bloom_user");
  clearAccountCache(sessionStorage);
}

// Never migrate shared legacy credentials into a tab. Require a fresh login.
function clearAccountCache(storage) {
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key?.startsWith("bloom_account_data_")) storage.removeItem(key);
  }
}

function clearLegacyStorage() {
  localStorage.removeItem(REGISTERED_STUDENTS_KEY);
  localStorage.removeItem("bloom_token");
  localStorage.removeItem("bloom_user");
  clearAccountCache(localStorage);
}

// Restore only this tab's session and verify it against the server.
export async function restoreAuthSession() {
  clearLegacyStorage();
  const token = getToken();
  if (isDemoToken(token)) {
    clearAuthSession();
    return null;
  }
  try {
    // Trust the server, never the cached user's role or identity.
    const account = await apiRequest("/auth/me");
    if (getToken() !== token) return null;
    const session = { access_token: token, user_id: account.id, email: account.email, role: account.role };
    setAuthSession(session);
    return session;
  } catch (error) {
    if (getToken() === token) clearAuthSession();
    throw error;
  }
}

export async function endAuthSession() {
  const token = getToken();
  // apiRequest captures the token before clearing local state.
  const revocation = !isDemoToken(token)
    ? apiRequest("/auth/logout", { method: "POST" }).catch(() => {})
    : Promise.resolve();
  clearAuthSession();
  await revocation;
}

function getAccountKey(user) {
  const current = getStoredUser();
  if (!getToken() || !current || !user || current.user_id !== user.user_id || current.email !== user.email) return null;
  return `bloom_account_data_id_${current.user_id}`;
}

export function getAccountData(user = getStoredUser()) {
  const key = getAccountKey(user);
  if (!key) return {};
  try { return JSON.parse(sessionStorage.getItem(key) || "{}"); }
  catch { return {}; }
}

export function saveAccountData(partialData, user = getStoredUser()) {
  const key = getAccountKey(user);
  if (!key) return {};
  const next = { ...getAccountData(user), ...partialData };
  sessionStorage.setItem(key, JSON.stringify(next));
  return next;
}

// Bind multi-step actions to the identity that owns the form.
export function assertActiveSession(expected) {
  const current = getStoredUser();
  if (!expected?.access_token || isDemoToken(expected.access_token) ||
      getToken() !== expected.access_token || current?.user_id !== expected.user_id ||
      current?.email !== expected.email || current?.role !== expected.role) {
    throw new Error("Your account session changed. Please reopen the page and log in again if needed.");
  }
  return expected.access_token;
}

export async function accountRequest(expected, path, options = {}) {
  const token = assertActiveSession(expected);
  const result = await apiRequest(path, { ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` } });
  assertActiveSession(expected);
  return result;
}

// Turns the backend error body into a short readable sentence.
function errorMessage(data) {
  const detail = data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    // FastAPI validation errors (422): [{ loc: ["body", "password"], msg: "..." }]
    return detail
      .map((item) => {
        const field = String(item?.loc?.[item.loc.length - 1] ?? "")
          .replace(/_/g, " ");
        const label = field ? field.charAt(0).toUpperCase() + field.slice(1) : "";
        return label ? `${label}: ${item.msg}` : item.msg;
      })
      .join(". ");
  }
  return "Something went wrong. Please try again.";
}

// True only when the backend is really down: the request never arrived, or
// the Vite proxy answered with a 5xx that has no JSON detail from the backend.
// A server error WITH a detail (for example the 503 "Unable to send
// verification email") comes from the backend, so it is NOT "unavailable".
export function isBackendUnavailable(err) {
  if (err?.network) return true;
  return typeof err?.status === "number" && err.status >= 500 && !err.hasDetail;
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    const networkError = new Error("Cannot reach the server. Please try again.");
    networkError.network = true;
    throw networkError;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(errorMessage(data));
    error.status = response.status;
    error.hasDetail = data?.detail !== undefined;
    throw error;
  }

  return data;
}
// ---------- Pictures ----------

// Turns "/uploads/abc.jpg" (what the backend stores) into a link the browser can open.
export function imageSrc(url) {
  if (!url) return "";
  if (url.startsWith("/uploads/")) return `${API_BASE}${url}`;
  return url; // already a full link or a local preview (data:...)
}

// Sends a picture to the backend and returns its link, e.g. "/uploads/abc.jpg".
// Pass a token when the caller keeps its own (the organization/admin app).
export async function uploadImage(file, token = getToken()) {
  if (!file) throw new Error("Please choose a picture.");
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("The picture is too large. Maximum size is 2 MB.");
  }
  const body = new FormData();
  body.append("file", file);

  let response;
  try {
    response = await fetch(`${API_BASE}/uploads/image`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    });
  } catch {
    throw new Error("Cannot reach the server. Please try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string" ? data.detail : "Upload failed. Please try again."
    );
  }
  return data.url;
}
