const { loadEvents } = require("./_data");

module.exports = function handler(req, res) {
  const events = loadEvents();
  const index = Math.floor(Math.random() * events.length);
  res.status(200).json(events[index] || null);
};
