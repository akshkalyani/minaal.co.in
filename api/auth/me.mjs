import { requireAuth } from "../_lib/requireAuth.mjs";

export default async function handler(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");
  res.json({ email: user.sub, role: user.role, name: user.name });
}
