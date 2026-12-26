import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET);

export function readSession(req) {
  return /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
}

export async function requireAuth(req, res, roles = []) {
  try {
    const { payload } = await jwtVerify(readSession(req), secret);
    if (roles.length && !roles.includes(payload.role)) throw new Error("forbidden");
    return payload;
  } catch {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
}
