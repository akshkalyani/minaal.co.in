import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

const USERS = JSON.parse(process.env.ADMIN_USERS || "[]"); // [{email, hash, role, name}]
const secret = process.env.JWT_SECRET?.trim() && new TextEncoder().encode(process.env.JWT_SECRET);
const useLiveLogin =
  process.env.STUDIO_USE_LIVE_LOGIN === "true" &&
  process.env.NODE_ENV === "development" &&
  (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "development");
// Compared against when the email is unknown, so response timing doesn't reveal valid emails.
const DUMMY_HASH = useLiveLogin ? null : bcrypt.hashSync("not-a-real-password", 12);

async function verifyStudioAccount(email, password) {
  const response = await fetch("https://studio.minaal.co.in/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 401) return null;
  if (response.status !== 200) throw new Error("Studio login unavailable");

  // Only the verified identity crosses into the local session. Discard the live cookie.
  const account = await response.json();
  if (account?.email !== email || !["ceo", "management"].includes(account.role)) {
    throw new Error("Invalid Studio account response");
  }
  return { email, role: account.role, name: account.name };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (!secret || (!useLiveLogin && !USERS.length)) {
    return res.status(503).json({ error: "Sign in is unavailable." });
  }

  if (useLiveLogin) {
    const { host, origin } = req.headers;
    const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
    const sameOrigin = !origin || origin === `http://${host}` || origin === `https://${host}`;
    if (!loopback || !sameOrigin) {
      return res.status(403).json({ error: "Open Studio on localhost to sign in." });
    }
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = req.body?.password;
  if (!email || typeof password !== "string" || !password) {
    return res.status(400).json({ error: "Enter your email and password." });
  }

  let user;
  if (useLiveLogin) {
    try {
      user = await verifyStudioAccount(email, password);
    } catch {
      return res.status(502).json({ error: "Could not verify your Studio account." });
    }
  } else {
    user = USERS.find((u) => u.email === email);
    const ok = await bcrypt.compare(password, user?.hash ?? DUMMY_HASH);
    if (!ok) user = null;
  }
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const token = await new SignJWT({ role: user.role, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.email)
    .setExpirationTime("8h")
    .sign(secret);

  res.setHeader(
    "Set-Cookie",
    `session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`,
  );
  return res.status(200).json({ email: user.email, role: user.role, name: user.name });
}
