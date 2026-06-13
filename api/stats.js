const { loadEvents } = require("./_data");

module.exports = function handler(req, res) {
  const events = loadEvents();
  const byType = {};
  const byRegion = {};

  events.forEach((event) => {
    byType[event.type] = (byType[event.type] || 0) + 1;
    byRegion[event.region] = (byRegion[event.region] || 0) + 1;
  });

  res.status(200).json({
    total: events.length,
    earliest: events[0],
    latest: events[events.length - 1],
    byType,
    byRegion
  });
};
