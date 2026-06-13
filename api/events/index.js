const { collectFacets, filterEvents, loadEvents } = require("../_data");

module.exports = function handler(req, res) {
  if (req.method === "POST") {
    res.status(501).json({
      error: "Adding entries on Vercel needs a database. Use Google sign in first, then add a database such as Supabase."
    });
    return;
  }

  const events = loadEvents();
  const filtered = filterEvents(events, req.query || {});
  res.status(200).json({ events: filtered, total: filtered.length, facets: collectFacets(events) });
};
