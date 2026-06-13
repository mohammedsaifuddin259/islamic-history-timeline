const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 4173;
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const EVENTS_FILE = path.join(DATA_DIR, "events.json");
const CUSTOM_FILE = path.join(DATA_DIR, "custom-events.json");
const SOURCES_FILE = path.join(DATA_DIR, "sources.json");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const sessions = new Map();
const oauthStates = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon"
};

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": mimeTypes[".json"] });
  res.end(JSON.stringify(body));
}

function sendJsonWithHeaders(res, status, body, headers) {
  res.writeHead(status, { "Content-Type": mimeTypes[".json"], ...headers });
  res.end(JSON.stringify(body));
}

function sendText(res, status, body) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(body);
}

function loadEvents() {
  const base = readJson(EVENTS_FILE, []);
  const custom = readJson(CUSTOM_FILE, []);
  return [...base, ...custom].sort((a, b) => a.year - b.year);
}

function filterEvents(events, query) {
  const era = query.get("era") || "all";
  const type = query.get("type") || "all";
  const region = query.get("region") || "all";
  const search = (query.get("q") || "").trim().toLowerCase();

  return events.filter((event) => {
    const eraMatch = era === "all" || event.era === era;
    const typeMatch = type === "all" || event.type === type;
    const regionMatch = region === "all" || event.region === region;
    const haystack = [
      event.title,
      event.place,
      event.summary,
      event.details,
      event.people.join(" "),
      event.tags.join(" ")
    ].join(" ").toLowerCase();
    const searchMatch = !search || haystack.includes(search);
    return eraMatch && typeMatch && regionMatch && searchMatch;
  });
}

function collectFacets(events) {
  const unique = (key) => [...new Set(events.map((event) => event[key]))].sort();
  return {
    eras: unique("era"),
    types: unique("type"),
    regions: unique("region")
  };
}

function receiveBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body is too large."));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseCookies(req) {
  const cookieHeader = req.headers.cookie || "";
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((cookie) => cookie.trim().split("="))
      .filter(([key, value]) => key && value)
      .map(([key, value]) => [decodeURIComponent(key), decodeURIComponent(value)])
  );
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const candidate = hashPassword(password, salt).split(":")[1];
  return crypto.timingSafeEqual(Buffer.from(candidate, "hex"), Buffer.from(hash, "hex"));
}

function cleanUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    provider: user.provider || "email",
    createdAt: user.createdAt
  };
}

function currentUser(req) {
  const cookies = parseCookies(req);
  const userId = sessions.get(cookies.session || "");
  if (!userId) return null;
  const users = readJson(USERS_FILE, []);
  return cleanUser(users.find((user) => user.id === userId));
}

function sessionCookie(value, maxAge) {
  return `session=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

function validateAuthInput(input, mode) {
  const name = String(input.name || "").trim();
  const email = String(input.email || "").trim().toLowerCase();
  const password = String(input.password || "");

  if (mode === "signup" && name.length < 2) {
    return { error: "Please enter your name." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Please enter a valid email address." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  return { name, email, password };
}

function appUrl(req) {
  return process.env.APP_URL || `${req.headers["x-forwarded-proto"] || "http"}://${req.headers.host}`;
}

async function sendVerificationEmail(req, user) {
  const verifyUrl = `${appUrl(req)}/verify.html?token=${encodeURIComponent(user.emailVerifyToken)}`;
  const from = process.env.FROM_EMAIL || "Islamic History Timeline <onboarding@resend.dev>";

  if (!process.env.RESEND_API_KEY) {
    console.log(`Email verification link for ${user.email}: ${verifyUrl}`);
    return { sent: false, developmentLink: verifyUrl };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [user.email],
      subject: "Verify your Islamic History Timeline account",
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #18201d;">
          <h1>Verify your email</h1>
          <p>Hello ${user.name},</p>
          <p>Click the button below to verify your account.</p>
          <p>
            <a href="${verifyUrl}" style="background:#bd8a32;color:#21180b;padding:12px 18px;text-decoration:none;font-weight:700;display:inline-block;">
              Verify Email
            </a>
          </p>
          <p>If the button does not work, copy and paste this link:</p>
          <p>${verifyUrl}</p>
        </div>
      `
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Email provider error: ${errorText}`);
  }

  return { sent: true };
}

function saveUser(updatedUser) {
  const users = readJson(USERS_FILE, []);
  const next = users.map((user) => (user.id === updatedUser.id ? updatedUser : user));
  writeJson(USERS_FILE, next);
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

function googleRedirectUri(req) {
  return `${appUrl(req)}/auth/google/callback`;
}

function createSession(res, user) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, user.id);
  return { "Set-Cookie": sessionCookie(token, 60 * 60 * 24 * 7) };
}

async function exchangeGoogleCode(req, code) {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
    redirect_uri: googleRedirectUri(req),
    grant_type: "authorization_code"
  });

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok) {
    throw new Error(tokenData.error_description || tokenData.error || "Google token exchange failed.");
  }

  const userResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  const googleUser = await userResponse.json();
  if (!userResponse.ok) {
    throw new Error(googleUser.error_description || googleUser.error || "Could not read Google user profile.");
  }
  return googleUser;
}

function findOrCreateGoogleUser(profile) {
  const users = readJson(USERS_FILE, []);
  let user = users.find((item) => item.googleSub === profile.sub || item.email === String(profile.email || "").toLowerCase());
  if (user) {
    user.name = user.name || profile.name || profile.email;
    user.email = String(profile.email || user.email).toLowerCase();
    user.emailVerified = Boolean(profile.email_verified);
    user.provider = user.provider || "google";
    user.googleSub = profile.sub;
    saveUser(user);
    return user;
  }

  user = {
    id: crypto.randomUUID(),
    name: profile.name || profile.email,
    email: String(profile.email || "").toLowerCase(),
    emailVerified: Boolean(profile.email_verified),
    provider: "google",
    googleSub: profile.sub,
    createdAt: new Date().toISOString()
  };
  writeJson(USERS_FILE, [...users, user]);
  return user;
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

function normalizeEntry(input) {
  const title = String(input.title || "").trim();
  const year = Number(input.year);
  const summary = String(input.summary || "").trim();

  if (!title || !Number.isFinite(year) || !summary) {
    return { error: "Title, year, and summary are required." };
  }

  const entry = {
    id: `${year}-${slugify(title)}`,
    year,
    displayDate: String(input.displayDate || year).trim(),
    title,
    era: String(input.era || "Community").trim(),
    type: String(input.type || "Event").trim(),
    region: String(input.region || "Global").trim(),
    place: String(input.place || "Unknown").trim(),
    summary,
    details: String(input.details || summary).trim(),
    people: String(input.people || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    tags: String(input.tags || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    image: String(input.image || "").trim(),
    imageCredit: String(input.imageCredit || "").trim(),
    sourceUrl: String(input.sourceUrl || "").trim()
  };

  return { entry };
}

async function handleApi(req, res, url) {
  const events = loadEvents();

  if (req.method === "GET" && url.pathname === "/api/auth/me") {
    sendJson(res, 200, { user: currentUser(req) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/signup") {
    try {
      const body = await receiveBody(req);
      const input = validateAuthInput(JSON.parse(body), "signup");
      if (input.error) {
        sendJson(res, 400, { error: input.error });
        return;
      }
      const users = readJson(USERS_FILE, []);
      if (users.some((user) => user.email === input.email)) {
        sendJson(res, 409, { error: "An account with this email already exists." });
        return;
      }
      const user = {
        id: crypto.randomUUID(),
        name: input.name,
        email: input.email,
        passwordHash: hashPassword(input.password),
        emailVerified: false,
        emailVerifyToken: crypto.randomBytes(32).toString("hex"),
        emailVerifyTokenCreatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      writeJson(USERS_FILE, [...users, user]);
      const emailResult = await sendVerificationEmail(req, user);
      sendJson(res, 201, {
        user: cleanUser(user),
        message: emailResult.sent
          ? "Account created. Please check your email to verify your account."
          : "Account created. Email sending is not configured yet, so use the development verification link.",
        developmentLink: emailResult.developmentLink
      });
    } catch (error) {
      sendJson(res, 400, { error: error.message || "Could not create account. Check the form values." });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/auth/verify") {
    const token = String(url.searchParams.get("token") || "");
    const users = readJson(USERS_FILE, []);
    const user = users.find((item) => item.emailVerifyToken === token);
    if (!user) {
      sendJson(res, 400, { error: "Verification link is invalid or already used." });
      return;
    }
    user.emailVerified = true;
    delete user.emailVerifyToken;
    delete user.emailVerifyTokenCreatedAt;
    saveUser(user);
    const sessionToken = crypto.randomBytes(32).toString("hex");
    sessions.set(sessionToken, user.id);
    sendJsonWithHeaders(res, 200, { user: cleanUser(user) }, { "Set-Cookie": sessionCookie(sessionToken, 60 * 60 * 24 * 7) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/resend-verification") {
    try {
      const body = await receiveBody(req);
      const email = String(JSON.parse(body).email || "").trim().toLowerCase();
      const users = readJson(USERS_FILE, []);
      const user = users.find((item) => item.email === email);
      if (!user) {
        sendJson(res, 404, { error: "No account found for this email." });
        return;
      }
      if (user.emailVerified) {
        sendJson(res, 200, { message: "This email is already verified." });
        return;
      }
      user.emailVerifyToken = crypto.randomBytes(32).toString("hex");
      user.emailVerifyTokenCreatedAt = new Date().toISOString();
      saveUser(user);
      const emailResult = await sendVerificationEmail(req, user);
      sendJson(res, 200, {
        message: emailResult.sent
          ? "Verification email sent. Please check your inbox."
          : "Email sending is not configured yet, so use the development verification link.",
        developmentLink: emailResult.developmentLink
      });
    } catch (error) {
      sendJson(res, 400, { error: error.message || "Could not send verification email." });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/signin") {
    try {
      const body = await receiveBody(req);
      const input = validateAuthInput(JSON.parse(body), "signin");
      if (input.error) {
        sendJson(res, 400, { error: input.error });
        return;
      }
      const users = readJson(USERS_FILE, []);
      const user = users.find((item) => item.email === input.email);
      if (!user || !verifyPassword(input.password, user.passwordHash)) {
        sendJson(res, 401, { error: "Email or password is incorrect." });
        return;
      }
      if (!user.emailVerified) {
        sendJson(res, 403, { error: "Please verify your email before signing in." });
        return;
      }
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, user.id);
      sendJsonWithHeaders(res, 200, { user: cleanUser(user) }, { "Set-Cookie": sessionCookie(token, 60 * 60 * 24 * 7) });
    } catch (error) {
      sendJson(res, 400, { error: "Could not sign in. Check the form values." });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/signout") {
    const cookies = parseCookies(req);
    if (cookies.session) sessions.delete(cookies.session);
    sendJsonWithHeaders(res, 200, { ok: true }, { "Set-Cookie": sessionCookie("", 0) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/events") {
    const filtered = filterEvents(events, url.searchParams);
    sendJson(res, 200, { events: filtered, total: filtered.length, facets: collectFacets(events) });
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/events/")) {
    const id = decodeURIComponent(url.pathname.replace("/api/events/", ""));
    const event = events.find((item) => item.id === id);
    sendJson(res, event ? 200 : 404, event || { error: "Event not found." });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/spotlight") {
    const index = Math.floor(Math.random() * events.length);
    sendJson(res, 200, events[index] || null);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/sources") {
    sendJson(res, 200, { sources: readJson(SOURCES_FILE, []) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/stats") {
    const byType = {};
    const byRegion = {};
    events.forEach((event) => {
      byType[event.type] = (byType[event.type] || 0) + 1;
      byRegion[event.region] = (byRegion[event.region] || 0) + 1;
    });
    sendJson(res, 200, {
      total: events.length,
      earliest: events[0],
      latest: events[events.length - 1],
      byType,
      byRegion
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/events") {
    if (!currentUser(req)) {
      sendJson(res, 401, { error: "Please sign in before adding timeline entries." });
      return;
    }
    try {
      const body = await receiveBody(req);
      const parsed = JSON.parse(body);
      const result = normalizeEntry(parsed);
      if (result.error) {
        sendJson(res, 400, { error: result.error });
        return;
      }
      const custom = readJson(CUSTOM_FILE, []);
      const next = [...custom.filter((item) => item.id !== result.entry.id), result.entry];
      writeJson(CUSTOM_FILE, next.sort((a, b) => a.year - b.year));
      sendJson(res, 201, result.entry);
    } catch (error) {
      sendJson(res, 400, { error: "Could not save entry. Check the form values." });
    }
    return;
  }

  sendJson(res, 404, { error: "API route not found." });
}

async function handleOAuth(req, res, url) {
  if (req.method === "GET" && url.pathname === "/auth/google") {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      redirect(res, "/signin.html?error=google_not_configured");
      return;
    }
    const state = crypto.randomBytes(24).toString("hex");
    oauthStates.set(state, Date.now());
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", googleRedirectUri(req));
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("prompt", "select_account");
    redirect(res, authUrl.toString());
    return;
  }

  if (req.method === "GET" && url.pathname === "/auth/google/callback") {
    try {
      const state = String(url.searchParams.get("state") || "");
      const code = String(url.searchParams.get("code") || "");
      if (!state || !oauthStates.has(state)) {
        redirect(res, "/signin.html?error=invalid_google_state");
        return;
      }
      oauthStates.delete(state);
      if (!code) {
        redirect(res, "/signin.html?error=missing_google_code");
        return;
      }
      const profile = await exchangeGoogleCode(req, code);
      const user = findOrCreateGoogleUser(profile);
      if (!user.emailVerified) {
        redirect(res, "/signin.html?error=google_email_not_verified");
        return;
      }
      res.writeHead(302, { Location: "/#add-entry", ...createSession(res, user) });
      res.end();
    } catch (error) {
      console.error(error);
      redirect(res, "/signin.html?error=google_signin_failed");
    }
    return;
  }

  sendText(res, 404, "OAuth route not found");
}

function serveStatic(req, res, url) {
  const requestPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const decoded = decodeURIComponent(requestPath);
  const filePath = path.normalize(path.join(PUBLIC_DIR, decoded));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendText(res, 404, "Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    await handleApi(req, res, url);
    return;
  }
  if (url.pathname.startsWith("/auth/")) {
    await handleOAuth(req, res, url);
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log(`Islamic History Timeline is running at http://${HOST}:${PORT}`);
});
