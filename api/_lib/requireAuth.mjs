import { jwtVerify } from "jose";

const secret = process.env.JWT_SECRET?.trim() && new TextEncoder().encode(process.env.JWT_SECRET);

export function readSession(req) {
  return /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
}

export async function requireAuth(req, res, roles = []) {
  try {
    if (!secret) throw new Error("Session signing is not configured.");
    const { payload } = await jwtVerify(readSession(req), secret, { algorithms: ["HS256"] });
    if (roles.length && !roles.includes(payload.role)) throw new Error("forbidden");
    return payload;
  } catch {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
}
