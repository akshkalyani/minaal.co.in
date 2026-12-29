// Credentials live on the server (api/auth/*). The browser only caches "who am I"
// for rendering; the HttpOnly session cookie is the real authority.
const SESSION_KEY = "mn_studio_session";

const cache = (session) => {
  if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else sessionStorage.removeItem(SESSION_KEY);
  return session;
};

export async function login(email, password) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (res.status === 401) return null;
  if (!res.ok) {
    const error = new Error("Login failed");
    error.status = res.status;
    throw error;
  }
  return cache(await res.json());
}

export async function fetchSession() {
  try {
    const res = await fetch("/api/auth/me");
    return cache(res.ok ? await res.json() : null);
  } catch {
    // Avoid bouncing back from login with a stale cached session.
    return cache(null);
  }
}

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function logout() {
  cache(null);
  return fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
}
