import { createHash, timingSafeEqual } from "node:crypto";

export function authorizeRequest(req, env = process.env) {
  const isLocal =
    env.NODE_ENV !== "production" &&
    (!env.VERCEL_ENV || env.VERCEL_ENV === "development");

  if (
    isLocal &&
    env.GST_ALLOW_UNAUTHENTICATED_LOCAL === "true"
  ) {
    return true;
  }

  const expected = env.GST_ACCESS_PASSWORD;
  const supplied = req.headers["x-gst-access"];

  if (!expected || typeof supplied !== "string") {
    return false;
  }

  const hash = (value) =>
    createHash("sha256").update(value).digest();

  return timingSafeEqual(
    hash(expected),
    hash(supplied)
  );
}