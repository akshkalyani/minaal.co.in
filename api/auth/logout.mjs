export default function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Set-Cookie", "session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0");
  res.status(204).end();
}
