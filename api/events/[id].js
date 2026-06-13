const { loadEvents } = require("../_data");

module.exports = function handler(req, res) {
  const events = loadEvents();
  const event = events.find((item) => item.id === req.query.id);
  if (!event) {
    res.status(404).json({ error: "Event not found." });
    return;
  }
  res.status(200).json(event);
};
