const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(process.cwd(), "data");

function readJson(fileName, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, fileName), "utf8"));
  } catch (error) {
    return fallback;
  }
}

function loadEvents() {
  const base = readJson("events.json", []);
  const custom = readJson("custom-events.json", []);
  return [...base, ...custom].sort((a, b) => a.year - b.year);
}

function collectFacets(events) {
  const unique = (key) => [...new Set(events.map((event) => event[key]))].sort();
  return {
    eras: unique("era"),
    types: unique("type"),
    regions: unique("region")
  };
}

function filterEvents(events, query) {
  const era = query.era || "all";
  const type = query.type || "all";
  const region = query.region || "all";
  const search = String(query.q || "").trim().toLowerCase();

  return events.filter((event) => {
    const haystack = [
      event.title,
      event.place,
      event.summary,
      event.details,
      (event.people || []).join(" "),
      (event.tags || []).join(" ")
    ].join(" ").toLowerCase();

    return (era === "all" || event.era === era)
      && (type === "all" || event.type === type)
      && (region === "all" || event.region === region)
      && (!search || haystack.includes(search));
  });
}

module.exports = {
  collectFacets,
  filterEvents,
  loadEvents,
  readJson
};
