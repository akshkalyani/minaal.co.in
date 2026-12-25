const SESSION_KEY = 'mn_studio_session';

// Passwords stored as SHA-256 hashes — never plaintext.
const USERS = [
  {
    email: 'team@minaal.co.in',
    passwordHash: '767c75699abbf41e5fff051d5860a3535b57f9881c2f62524352a418e2e94263',
    role: 'management',
    name: 'Management',
  },
  {
    email: 'ceodlk@minaal.co.in',
    passwordHash: '95cdc1124db3c1a95f6968e3288c074a6cbaea810f96cebab53174bb450fa220',
    role: 'ceo',
    name: 'CEO',
  },
];

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function login(email, password) {
  const hash = await sha256(password);
  const user = USERS.find(
    u => u.email === email.trim().toLowerCase() && u.passwordHash === hash
  );
  if (!user) return null;
  const session = { role: user.role, email: user.email, name: user.name };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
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
  sessionStorage.removeItem(SESSION_KEY);
}
