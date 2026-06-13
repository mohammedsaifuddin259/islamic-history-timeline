const http = require("http");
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
  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log(`Islamic History Timeline is running at http://${HOST}:${PORT}`);
});
