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

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data.detail === "string"
        ? data.detail
        : "Something went wrong. Please try again.";
    throw new Error(message);
  }

  return data;
}