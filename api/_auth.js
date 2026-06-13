const crypto = require("crypto");

const COOKIE_NAME = "session";
const STATE_COOKIE = "oauth_state";
const ONE_WEEK = 60 * 60 * 24 * 7;

function appUrl(req) {
  return process.env.APP_URL || `https://${req.headers.host}`;
}

function parseCookies(req) {
  return Object.fromEntries(
    String(req.headers.cookie || "")
      .split(";")
      .map((cookie) => cookie.trim().split("="))
      .filter(([key, value]) => key && value)
      .map(([key, value]) => [decodeURIComponent(key), decodeURIComponent(value)])
  );
}

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function sign(value) {
  const secret = process.env.SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET || "development-secret";
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function createSessionToken(user) {
  const payload = base64url(JSON.stringify({
    id: user.id || user.email,
    name: user.name,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    provider: user.provider || "google",
    iat: Date.now(),
    exp: Date.now() + ONE_WEEK * 1000
  }));
  return `${payload}.${sign(payload)}`;
}

function readSession(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token || !token.includes(".")) return null;
  const [payload, signature] = token.split(".");
  if (sign(payload) !== signature) return null;
  try {
    const data = JSON.parse(Buffer.from(payload.replaceAll("-", "+").replaceAll("_", "/"), "base64").toString("utf8"));
    if (!data.exp || data.exp < Date.now()) return null;
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      emailVerified: Boolean(data.emailVerified),
      provider: data.provider || "google"
    };
  } catch (error) {
    return null;
  }
}

function cookie(name, value, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function redirect(res, location, cookies = []) {
  const headers = { Location: location };
  if (cookies.length) headers["Set-Cookie"] = cookies;
  res.writeHead(302, headers);
  res.end();
}

module.exports = {
  ONE_WEEK,
  STATE_COOKIE,
  appUrl,
  cookie,
  createSessionToken,
  parseCookies,
  readSession,
  redirect
};
