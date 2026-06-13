const { readSession } = require("../_auth");

module.exports = function handler(req, res) {
  res.status(200).json({ user: readSession(req) });
};
