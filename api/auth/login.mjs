import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

const USERS = JSON.parse(process.env.ADMIN_USERS || "[]"); // [{email, hash, role, name}]
const secret = new TextEncoder().encode(process.env.JWT_SECRET);
// Compared against when the email is unknown, so response timing doesn't reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const { email = "", password = "" } = req.body ?? {};
  const user = USERS.find((u) => u.email === String(email).trim().toLowerCase());
  const ok = await bcrypt.compare(String(password), user?.hash ?? DUMMY_HASH);
  if (!user || !ok) return res.status(401).json({ error: "Invalid credentials" });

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
