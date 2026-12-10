const API_BASE = "/api";
const REGISTERED_STUDENTS_KEY = "bloom_registered_students";

export function getToken() {
  return localStorage.getItem("bloom_token");
}

export function isDemoToken(token = getToken()) {
  return !token || token === "demo-token";
}

export function isBuiltInDemoStudent(user = getStoredUser()) {
  return user?.email?.trim().toLowerCase() === "faisal.alotaibi@bloom.test";
}

export function getRegisteredStudents() {
  try {
    return JSON.parse(localStorage.getItem(REGISTERED_STUDENTS_KEY) || "[]");
  } catch {
    return [];
  }
}

export function registerLocalStudent({ full_name, university, email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return null;

  const current = getRegisteredStudents();
  const existingIndex = current.findIndex(
    (item) => String(item.email || "").toLowerCase() === cleanEmail
  );

  const accountRecord = {
    user_id: existingIndex >= 0 ? current[existingIndex].user_id : Date.now(),
    full_name: full_name || cleanEmail.split("@")[0],
    university: university || "",
    email: cleanEmail,
    password: password || "",
    role: "student",
  };

  const next =
    existingIndex >= 0
      ? current.map((item, idx) => (idx === existingIndex ? accountRecord : item))
      : [...current, accountRecord];

  localStorage.setItem(REGISTERED_STUDENTS_KEY, JSON.stringify(next));
  return accountRecord;
}

export function findLocalStudentLogin(email, password) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return null;

  const found = getRegisteredStudents().find(
    (item) => String(item.email || "").toLowerCase() === cleanEmail
  );
  if (!found) return null;

  if (found.password && password && found.password !== password) {
    return { error: "Incorrect password for this account." };
  }

  return {
    session: {
      access_token: "demo-token",
      user_id: found.user_id,
      full_name: found.full_name,
      university: found.university,
      email: found.email,
      role: "student",
    },
  };
}

export function setAuthSession({
  access_token,
  user_id,
  email,
  role,
  full_name,
  university,
}) {
  localStorage.setItem("bloom_token", access_token);
  localStorage.setItem(
    "bloom_user",
    JSON.stringify({ user_id, email, role, full_name, university })
  );
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("bloom_user") || "null");
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  localStorage.removeItem("bloom_token");
  localStorage.removeItem("bloom_user");
}

function getAccountKey(user) {
  const idPart =
    user?.email?.trim().toLowerCase() ||
    (user?.user_id ? `id_${user.user_id}` : "default_student");
  return `bloom_account_data_${idPart}`;
}

export function getAccountData(user = getStoredUser()) {
  try {
    return JSON.parse(localStorage.getItem(getAccountKey(user)) || "{}");
  } catch {
    return {};
  }
}

export function saveAccountData(partialData, user = getStoredUser()) {
  const current = getAccountData(user);
  const next = { ...current, ...partialData };
  localStorage.setItem(getAccountKey(user), JSON.stringify(next));
  return next;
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
